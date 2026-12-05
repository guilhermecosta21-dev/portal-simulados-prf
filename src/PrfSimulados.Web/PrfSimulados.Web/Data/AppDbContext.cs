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
    public DbSet<Simulado> Simulados => Set<Simulado>();
    public DbSet<Tentativa> Tentativas => Set<Tentativa>();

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

        // ---------------------------------------------------------- SIMULADOS
        modelBuilder.Entity<Simulado>(entity =>
        {
            entity.ToTable("simulados");
            entity.HasKey(s => s.Id);

            entity.Property(s => s.Id).HasColumnName("id");
            entity.Property(s => s.Titulo).HasColumnName("titulo").HasMaxLength(100).IsRequired();
            entity.Property(s => s.Descricao).HasColumnName("descricao").HasMaxLength(300);
            entity.Property(s => s.Nivel).HasColumnName("nivel").HasMaxLength(10).IsRequired();
            entity.Property(s => s.QtdQuestoes).HasColumnName("qtd_questoes");
            entity.Property(s => s.Publicado).HasColumnName("publicado").HasDefaultValue(false);
        });

        // --------------------------------------------------------- TENTATIVAS
        // As FKs (usuario_id, simulado_id) já existem no DDL; navegações do EF
        // serão adicionadas apenas quando algum endpoint precisar delas.
        modelBuilder.Entity<Tentativa>(entity =>
        {
            entity.ToTable("tentativas");
            entity.HasKey(t => t.Id);

            entity.Property(t => t.Id).HasColumnName("id");
            entity.Property(t => t.UsuarioId).HasColumnName("usuario_id");
            entity.Property(t => t.SimuladoId).HasColumnName("simulado_id");
            entity.Property(t => t.Status).HasColumnName("status").HasMaxLength(15).IsRequired();
            entity.Property(t => t.IniciadaEm).HasColumnName("iniciada_em").HasColumnType("datetime");
            entity.Property(t => t.FinalizadaEm).HasColumnName("finalizada_em").HasColumnType("datetime");
            entity.Property(t => t.TempoSegundos).HasColumnName("tempo_segundos").HasDefaultValue(0);
            entity.Property(t => t.Acertos).HasColumnName("acertos");
            entity.Property(t => t.Erros).HasColumnName("erros");
            entity.Property(t => t.EmBranco).HasColumnName("em_branco");
            entity.Property(t => t.NotaLiquida).HasColumnName("nota_liquida");

            // Índices do DDL: aceleram a checagem da RN05 e o status por aluno (RF02)
            entity.HasIndex(t => new { t.UsuarioId, t.SimuladoId, t.Status })
                  .HasDatabaseName("idx_tentativas_usuario_simulado_status");
            entity.HasIndex(t => t.SimuladoId).HasDatabaseName("idx_tentativas_simulado");
        });
    }
}