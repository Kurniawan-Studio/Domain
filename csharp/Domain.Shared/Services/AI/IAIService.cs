using Domain.Shared.DTOs.AI;

namespace Domain.Shared.Services.AI;

public interface IEmbeddingService
{
    Task<EmbeddingResponse> GenerateEmbeddingsAsync(EmbeddingRequest request, CancellationToken ct = default);
    Task<float[]> GenerateSingleEmbeddingAsync(string text, CancellationToken ct = default);
}

public interface ISemanticGradingService
{
    Task<SemanticGradeResponse> GradeAsync(SemanticGradeRequest request, CancellationToken ct = default);
    Task<SemanticGradeResponse> GradeWithRAGAsync(SemanticGradeRequest request, CancellationToken ct = default);
}

public interface IRAGService
{
    Task<RAGQueryResponse> QueryAsync(RAGQueryRequest request, CancellationToken ct = default);
    Task IndexConceptAsync(string conceptId, string title, string content, string[] tags, CancellationToken ct = default);
    Task RemoveConceptAsync(string conceptId, CancellationToken ct = default);
    Task ReindexAllAsync(CancellationToken ct = default);
}

public interface IAIService : IEmbeddingService, ISemanticGradingService, IRAGService
{
    Task<bool> HealthCheckAsync(CancellationToken ct = default);
}