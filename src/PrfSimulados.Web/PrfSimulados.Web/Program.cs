using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PrfSimulados.Web.Data;
using PrfSimulados.Web.Services.Auth;
using PrfSimulados.Web.Services.Questoes;
using PrfSimulados.Web.Services.Simulados;
using PrfSimulados.Web.Services.Tentativas;
using PrfSimulados.Web.Settings;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllersWithViews();

// ===== ANTES de builder.Build() =====

// 1) EF Core + MySQL (Microting) sobre o banco já criado pelo /database/ddl.sql.
//    SEM Migrations: não chamar Database.Migrate()/EnsureCreated() em lugar algum.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection não configurada.");

// MySQL Server 26.10 nativo (sem XAMPP). AutoDetect conecta e identifica o servidor.
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, ServerVersion.AutoDetect(connectionString)));
// Obs.: o serviço do MySQL Server 26.10 deve estar em execução no startup.
// Alternativa offline (sem conectar no startup):
//   new MySqlServerVersion(new Version(26, 10, 0))  // formato YY.M.P do novo versionamento

// 2) Opções JWT
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));

// 3) Autenticação JWT Bearer (Bloco 3)
var jwt = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>()!;

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false; // preserva "sub", "email" e "role" como emitidos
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
            NameClaimType = "sub",   // User.Identity.Name = id do usuário
            RoleClaimType = "role"   // habilita [Authorize(Roles = "Admin")] (RN02)
        };
    });

builder.Services.AddAuthorization();

// 4) Camada de serviço (DI)
builder.Services.AddScoped<IAuthService, AuthService>();

// Junto aos demais registros de serviço (após o AddScoped<IAuthService, AuthService>()):
builder.Services.AddScoped<ISimuladoService, SimuladoService>();
// using PrfSimulados.Web.Services.Simulados;

// Junto aos demais registros de serviço:
builder.Services.AddScoped<ITentativaService, TentativaService>();
// using PrfSimulados.Web.Services.Tentativas;

// Junto aos demais registros de serviço:
builder.Services.AddScoped<IQuestaoService, QuestaoService>();
// using PrfSimulados.Web.Services.Questoes;

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();

app.UseAuthentication();   // antes de UseAuthorization
app.UseAuthorization();

app.MapStaticAssets();

// Rotas de atributo dos controllers de API (o MapControllerRoute do MVC
// cobre apenas rotas convencionais das Views Razor):
app.MapControllers();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.Run();