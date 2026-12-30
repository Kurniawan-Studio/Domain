using Domain.Shared.DTOs.Jobs;
using Domain.Shared.Services.Jobs;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using CsvHelper;
using ClosedXML.Excel;

namespace Domain.Jobs.Jobs;

[Queue("export")]
public sealed class ExportReportJob : IExportReportService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ExportReportJob> _logger;
    private readonly ExportSettings _settings;

    public ExportReportJob(
        IServiceProvider serviceProvider,
        ILogger<ExportReportJob> logger,
        IOptions<ExportSettings> settings)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _settings = settings.Value;
        
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public async Task<JobResultDto> GenerateReportAsync(ExportReportJobDto request, CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();

        try
        {
            using var scope = _serviceProvider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();

            var data = await FetchReportDataAsync(db, request, ct);
            var filePath = await GenerateFileAsync(data, request, ct);

            stopwatch.Stop();

            return new JobResultDto(
                true,
                null,
                new Dictionary<string, object> 
                { 
                    ["filePath"] = filePath, 
                    ["format"] = request.Format.ToString(),
                    ["rows"] = data.Count 
                },
                stopwatch.Elapsed);
        }
        catch (Exception ex)
        {
            stopwatch.Stop();
            _logger.LogError(ex, "Failed to generate {Format} report for user {UserId}", request.Format, request.UserId);
            return new JobResultDto(false, ex.Message, null, stopwatch.Elapsed);
        }
    }

    public async Task<byte[]> GenerateCSVAsync(ExportReportJobDto request, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        var data = await FetchReportDataAsync(db, request, ct);

        using var memoryStream = new MemoryStream();
        using var writer = new StreamWriter(memoryStream);
        using var csv = new CsvWriter(writer, System.Globalization.CultureInfo.InvariantCulture);
        
        await csv.WriteRecordsAsync(data, ct);
        await writer.FlushAsync(ct);
        
        return memoryStream.ToArray();
    }

    public async Task<byte[]> GeneratePDFAsync(ExportReportJobDto request, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        var data = await FetchReportDataAsync(db, request, ct);

        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Margin(30);
                page.Header().Text($"Domain Learning Report - {request.Type}").FontSize(20).Bold().FontColor(Colors.Green.Darken2);
                page.Content().Table(table =>
                {
                    table.ColumnsDefinition(columns =>
                    {
                        columns.RelativeColumn(2); // Date
                        columns.RelativeColumn(2); // Concept
                        columns.RelativeColumn(1); // Score
                        columns.RelativeColumn(1); // Passed
                        columns.RelativeColumn(2); // State
                    });

                    table.Header(header =>
                    {
                        header.Cell().Background(Colors.Green.Darken2).FontColor(Colors.White).Padding(5).Text("Date");
                        header.Cell().Background(Colors.Green.Darken2).FontColor(Colors.White).Padding(5).Text("Concept");
                        header.Cell().Background(Colors.Green.Darken2).FontColor(Colors.White).Padding(5).Text("Score");
                        header.Cell().Background(Colors.Green.Darken2).FontColor(Colors.White).Padding(5).Text("Passed");
                        header.Cell().Background(Colors.Green.Darken2).FontColor(Colors.White).Padding(5).Text("State");
                    });

                    foreach (var row in data)
                    {
                        table.Cell().Padding(5).Text(row.EvaluatedAt.ToString("yyyy-MM-dd HH:mm"));
                        table.Cell().Padding(5).Text(row.ConceptId);
                        table.Cell().Padding(5).Text(row.Score.ToString());
                        table.Cell().Padding(5).Text(row.Passed ? "Yes" : "No");
                        table.Cell().Padding(5).Text(row.State.ToString());
                    }
                });
                page.Footer().AlignCenter().Text(text => text.Span("Page ").CurrentPageNumber().Span(" of ").TotalPages());
            });
        });

        return document.GeneratePdf();
    }

    public async Task<byte[]> GenerateXLSXAsync(ExportReportJobDto request, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        var data = await FetchReportDataAsync(db, request, ct);

        using var workbook = new XLWorkbook();
        var worksheet = workbook.Worksheets.Add("Report");

        // Headers
        worksheet.Cell(1, 1).Value = "Date";
        worksheet.Cell(1, 2).Value = "Concept";
        worksheet.Cell(1, 3).Value = "Score";
        worksheet.Cell(1, 4).Value = "Passed";
        worksheet.Cell(1, 5).Value = "State";
        worksheet.Row(1).Style.Font.Bold = true;

        // Data
        for (int i = 0; i < data.Count; i++)
        {
            var row = data[i];
            var r = i + 2;
            worksheet.Cell(r, 1).Value = row.EvaluatedAt.ToString("yyyy-MM-dd HH:mm");
            worksheet.Cell(r, 2).Value = row.ConceptId;
            worksheet.Cell(r, 3).Value = row.Score;
            worksheet.Cell(r, 4).Value = row.Passed ? "Yes" : "No";
            worksheet.Cell(r, 5).Value = row.State.ToString();
        }

        worksheet.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    private async Task<List<ReportRow>> FetchReportDataAsync(JobsDbContext db, ExportReportJobDto request, CancellationToken ct)
    {
        var query = db.UserAttempts
            .Where(a => a.UserId == request.UserId && a.EvaluatedAt >= request.StartDate && a.EvaluatedAt <= request.EndDate);

        if (request.Filters?.Length > 0)
        {
            // Apply additional filters
        }

        return await query
            .OrderByDescending(a => a.EvaluatedAt)
            .Select(a => new ReportRow
            {
                EvaluatedAt = a.EvaluatedAt,
                ConceptId = a.ConceptId,
                Score = a.Score,
                Passed = a.Passed,
                State = a.Passed ? "Passed" : "Failed"
            })
            .ToListAsync(ct);
    }

    private async Task<string> GenerateFileAsync(List<ReportRow> data, ExportReportJobDto request, CancellationToken ct)
    {
        var fileName = $"report_{request.UserId}_{request.Type}_{DateTime.UtcNow:yyyyMMdd_HHmmss}.{request.Format.ToString().ToLower()}";
        var filePath = Path.Combine(_settings.OutputPath, fileName);

        byte[] content = request.Format switch
        {
            ReportFormat.CSV => await GenerateCSVAsync(request, ct),
            ReportFormat.PDF => await GeneratePDFAsync(request, ct),
            ReportFormat.XLSX => await GenerateXLSXAsync(request, ct),
            ReportFormat.JSON => System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(data),
            _ => throw new ArgumentException($"Unsupported format: {request.Format}")
        };

        await File.WriteAllBytesAsync(filePath, content, ct);
        return filePath;
    }

    private sealed record ReportRow
    {
        public DateTime EvaluatedAt { get; set; }
        public string ConceptId { get; set; } = "";
        public int Score { get; set; }
        public bool Passed { get; set; }
        public string State { get; set; } = "";
    }
}

public sealed class ExportSettings
{
    public string OutputPath { get; set; } = "/app/exports";
}