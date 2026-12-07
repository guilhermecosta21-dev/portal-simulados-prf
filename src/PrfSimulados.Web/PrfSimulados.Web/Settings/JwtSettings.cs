namespace PrfSimulados.Web.Settings;

/// <summary>Opções fortemente tipadas da seção "Jwt" do appsettings.json.</summary>
public sealed class JwtSettings
{
    public const string SectionName = "Jwt";

    public string Key { get; init; } = null!;          // >= 32 caracteres (HS256)
    public string Issuer { get; init; } = null!;
    public string Audience { get; init; } = null!;
    public int ExpiracaoMinutos { get; init; } = 60;
}