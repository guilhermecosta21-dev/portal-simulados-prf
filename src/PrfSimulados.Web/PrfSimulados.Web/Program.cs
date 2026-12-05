using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Services.Auth;
using PrfSimulados.Web.Services.Simulados;
using PrfSimulados.Web.Services.Tentativas;
using PrfSimulados.Web.Settings;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// ============================================================================
// 1. CONFIGURAÇÃO DE SERVIÇOS (ANTES de builder.Build())
// ============================================================================

// 1.1) EF Core + MySQL (Microting) - SEM Migrations
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection não configurada no appsettings.json.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, ServerVersion.AutoDetect(connectionString)));

// 1.2) Opções JWT (Strongly Typed)
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));

// 1.3) Autenticação JWT Bearer
var jwt = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>()!;

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false; // Preserva "sub", "email" e "role" exatamente como emitidos
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "sub",   // User.Identity.Name = ID do usuário
            RoleClaimType = "role"   // Habilita [Authorize(Roles = "Admin")] (RN02)
        };
    });

builder.Services.AddAuthorization();

// 1.4) Camada de Serviço (DI)
builder.Services.AddScoped<IAuthService, AuthService>();

// Junto aos demais registros de serviço (após o AddScoped<IAuthService, AuthService>()):
builder.Services.AddScoped<ISimuladoService, SimuladoService>();
// using PrfSimulados.Web.Services.Simulados;

// Junto aos demais registros de serviço:
builder.Services.AddScoped<ITentativaService, TentativaService>();
// using PrfSimulados.Web.Services.Tentativas;

// 1.5) Controllers (Híbrido: MVC para Views Razor + [ApiController] para a API REST)
builder.Services.AddControllersWithViews();

var app = builder.Build();

// ============================================================================
// 2. PIPELINE DE REQUISIÇÕES (DEPOIS de app.Build())
// A ORDEM AQUI É RIGOROSA E CRÍTICA
// ============================================================================

// 2.1) Tratamento de erros e segurança (Ambiente)
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}

app.UseHttpsRedirection();

// 2.2) Arquivos estáticos (CSS, JS, imagens do front-end Razor)
app.UseStaticFiles();
app.MapStaticAssets(); // Novo no .NET 8/9/11 para assets com versionamento

// 2.3) Roteamento (DEVE vir antes de Auth e AuthZ)
app.UseRouting();

// 2.4) Autenticação e Autorização (DEPOIS do UseRouting)
app.UseAuthentication();
app.UseAuthorization();

// 2.5) Mapeamento de Endpoints (DEVE ser o último bloco)
// Mapeia os [ApiController] e [Route("api/...")]
app.MapControllers();

// Mapeas as rotas padrão do MVC (Views Razor)
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();

app.Run();