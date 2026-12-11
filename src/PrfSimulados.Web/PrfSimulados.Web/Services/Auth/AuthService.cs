using System.ComponentModel.DataAnnotations; // EmailAddressAttribute
using MySqlConnector;                        // MySqlException (erro 1062 = UNIQUE)
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PrfSimulados.Web.Contracts.Auth;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Models.Entities;
using PrfSimulados.Web.Settings;
using PrfSimulados.Web.Services.Auth;

namespace PrfSimulados.Web.Services.Auth;

/// <summary>
/// Regra de autenticação do RF01: valida credenciais contra a tabela usuarios
/// (hash BCrypt, Bloco 3) e emite token JWT com o perfil (RN02/RN07).
/// </summary>
public sealed class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly JwtSettings _jwt;

    // Hash fictício gerado uma única vez no startup. Quando o e-mail não existe,
    // executamos um Verify "dummy" para equalizar o tempo de resposta e dificultar
    // a enumeração de usuários por timing attack.
    private static readonly string DummyHash =
        BCrypt.Net.BCrypt.HashPassword("SenhaDummy@123", workFactor: 11);

    public AuthService(AppDbContext db, IOptions<JwtSettings> jwtOptions)
    {
        _db = db;
        _jwt = jwtOptions.Value;
    }

    public async Task<LoginResponseDto?> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        // Contrato do Bloco 6 prevê apenas 200/401: campos ausentes => credenciais inválidas.
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Senha))
            return null;

        var email = request.Email.Trim().ToLowerInvariant();

        // RN01: e-mail é único (UNIQUE no DDL) -> no máximo 1 registro.
        var usuario = await _db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Email == email, cancellationToken);

        if (usuario is null)
        {
            BCrypt.Net.BCrypt.Verify(request.Senha, DummyHash); // tempo de resposta constante
            return null;
        }

        if (!VerificarSenha(request.Senha, usuario.SenhaHash))
            return null;

        var (token, expiraEm) = GerarToken(usuario);

        return new LoginResponseDto(
            token,
            expiraEm,
            new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, usuario.Email, usuario.Perfil));
    }

    /// <summary>
    /// Compara a senha com o hash BCrypt. Um hash malformado no banco
    /// (ex.: placeholder "__COLE_AQUI_O_HASH_BCRYPT__" do seed ainda não substituído)
    /// é tratado como falha de autenticação, e não como exceção 500.
    /// </summary>
    private static bool VerificarSenha(string senha, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(senha, hash);
        }
        catch (Exception ex) when (ex is BCrypt.Net.SaltParseException or BCrypt.Net.HashInformationException)
        {
            return false;
        }
    }

    /// <summary>Gera o JWT assinado (HS256) com os claims de identidade e perfil.</summary>
    private (string Token, DateTime ExpiraEm) GerarToken(Usuario usuario)
    {
        var expiraEm = DateTime.UtcNow.AddMinutes(_jwt.ExpiracaoMinutos);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, usuario.Email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            // Perfil ('Admin'/'Aluno') habilita [Authorize(Roles = "Admin")] nos
            // próximos endpoints, conforme RN02 e RN07.
            new("role", usuario.Perfil)
        };

        var chave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key));

        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiraEm,
            signingCredentials: new SigningCredentials(chave, SecurityAlgorithms.HmacSha256));

        return (new JwtSecurityTokenHandler().WriteToken(token), expiraEm);
    }

        // ========================================================================
    // RF01 – Cadastro (POST /api/auth/register) → 201 / 400 / 409
    // ========================================================================

    public async Task<RegisterResult> RegisterAsync(RegisterRequestDto request, CancellationToken cancellationToken = default)
    {
        var nome  = request.Nome?.Trim() ?? string.Empty;
        var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        var senha = request.Senha ?? string.Empty; // senha NÃO é trimada: espaços são significativos

        // 400 – validações de campos + RN01 (centralizadas no serviço)
        var erros = ValidarCadastro(nome, email, senha);
        if (erros.Count > 0)
            return RegisterResult.Invalido(erros);

        // 409 – checagem prévia de e-mail único (RN01)
        if (await _db.Usuarios.AnyAsync(u => u.Email == email, cancellationToken))
            return RegisterResult.Conflito();

        var usuario = new Usuario
        {
            Nome      = nome,
            Email     = email,
            // Hash BCrypt (Bloco 3), mesmo work factor usado no login.
            // Obs. técnica: BCrypt opera sobre no máximo 72 bytes da senha.
            SenhaHash = BCrypt.Net.BCrypt.HashPassword(senha, workFactor: 11),
            Perfil    = "Aluno" // Bloco 6: cadastro público cria sempre 'Aluno' (RN02)
            // CriadoEm: gerado pelo banco (DEFAULT CURRENT_TIMESTAMP, ValueGeneratedOnAdd)
        };

        _db.Usuarios.Add(usuario);

        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException { Number: 1062 })
        {
            // Condição de corrida: dois cadastros simultâneos com o mesmo e-mail.
            // O índice UNIQUE uq_usuarios_email (DDL) é a garantia final da RN01;
            // aqui convertemos a violação em 409, e não em 500.
            return RegisterResult.Conflito();
        }

        return RegisterResult.ComSucesso(new UsuarioCriadoDto(
            usuario.Id, usuario.Nome, usuario.Email, usuario.Perfil, usuario.CriadoEm));
    }

    /// <summary>
    /// Validações do cadastro: campos obrigatórios, limites do DDL (Bloco 4)
    /// e RN01 (senha >= 8, com 1 maiúscula e 1 número). Acumula TODOS os erros
    /// para que a interface exiba a lista completa de uma só vez.
    /// </summary>
    private static List<string> ValidarCadastro(string nome, string email, string senha)
    {
        var erros = new List<string>();

        // nome VARCHAR(100) NOT NULL
        if (string.IsNullOrWhiteSpace(nome))
            erros.Add("O nome é obrigatório.");
        else if (nome.Length > 100)
            erros.Add("O nome deve ter no máximo 100 caracteres.");

        // email VARCHAR(150) NOT NULL UNIQUE
        if (string.IsNullOrWhiteSpace(email))
            erros.Add("O e-mail é obrigatório.");
        else if (email.Length > 150)
            erros.Add("O e-mail deve ter no máximo 150 caracteres.");
        else if (!new EmailAddressAttribute().IsValid(email))
            erros.Add("Informe um e-mail válido.");

        // RN01 – regras exatas da senha (nada além do que a Spec define)
        if (senha.Length < 8)
            erros.Add("A senha deve ter no mínimo 8 caracteres.");
        if (!senha.Any(char.IsUpper))
            erros.Add("A senha deve conter pelo menos 1 letra maiúscula.");
        if (!senha.Any(char.IsDigit))
            erros.Add("A senha deve conter pelo menos 1 número.");

        return erros;
    }
}