using Microsoft.EntityFrameworkCore;
using PrfSimulados.Web.Models.Entities;
using System.Reflection.Emit;

namespace PrfSimulados.Web.Data;

/// <summary>
/// Contexto EF Core sobre o banco JÁ CRIADO pelo /database/ddl.sql (Bloco 4).
/// SEM Migrations: não chamar Database.Migrate() nem EnsureCreated().
/// As demais tabelas (simulados, questoes, tentativas, respostas, disciplinas)
/// serão mapeadas nos próximos passos, conforme a Spec.
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Usuario> Usuarios => Set<Usuario>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Mapeamento explícito snake_case, idêntico ao DDL do Bloco 4
        modelBuilder.Entity<Usuario>(entity =>
        {
            entity.ToTable("usuarios");
            entity.HasKey(u => u.Id);

            entity.Property(u => u.Id).HasColumnName("id");
            entity.Property(u => u.Nome).HasColumnName("nome").HasMaxLength(100).IsRequired();
            entity.Property(u => u.Email).HasColumnName("email").HasMaxLength(150).IsRequired();
            entity.Property(u => u.SenhaHash).HasColumnName("senha_hash").HasMaxLength(255).IsRequired();
            entity.Property(u => u.Perfil).HasColumnName("perfil").HasMaxLength(20).IsRequired()
                  .HasDefaultValue("Aluno");
            entity.Property(u => u.CriadoEm).HasColumnName("criado_em")
                  .HasColumnType("datetime").ValueGeneratedOnAdd(); // DEFAULT CURRENT_TIMESTAMP

            // UNIQUE do DDL (RN01: e-mail único)
            entity.HasIndex(u => u.Email).IsUnique().HasDatabaseName("uq_usuarios_email");
        });
    }
}