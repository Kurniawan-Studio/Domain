using Domain.Shared.DTOs.AI;
using Domain.Shared.Services.AI;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Domain.AI.Controllers;

[ApiController]
[Route("api/v1/ai")]
[Authorize] // Requires valid JWT from Domain.Api
public sealed class AIGradingController : ControllerBase
{
    private readonly ISemanticGradingService _gradingService;
    private readonly IEmbeddingService _embeddingService;
    private readonly IRAGService _ragService;

    public AIGradingController(
        ISemanticGradingService gradingService,
        IEmbeddingService embeddingService,
        IRAGService ragService)
    {
        _gradingService = gradingService;
        _embeddingService = embeddingService;
        _ragService = ragService;
    }

    /// <summary>
    /// Semantic grading for Active Recall answers (enhancement over keyword-based)
    /// </summary>
    [HttpPost("grade-semantic")]
    [ProducesResponseType<SemanticGradeResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<SemanticGradeResponse>> GradeSemantic(
        [FromBody] SemanticGradeRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.ConceptId) || 
            string.IsNullOrWhiteSpace(request.Question) || 
            string.IsNullOrWhiteSpace(request.UserAnswer))
        {
            return BadRequest(new { error = "ConceptId, Question, and UserAnswer are required" });
        }

        var result = await _gradingService.GradeAsync(request, ct);
        return Ok(result);
    }

    /// <summary>
    /// Semantic grading with RAG-enhanced context
    /// </summary>
    [HttpPost("grade-semantic-rag")]
    [ProducesResponseType<SemanticGradeResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<SemanticGradeResponse>> GradeSemanticWithRAG(
        [FromBody] SemanticGradeRequest request,
        CancellationToken ct = default)
    {
        var result = await _gradingService.GradeWithRAGAsync(request, ct);
        return Ok(result);
    }

    /// <summary>
    /// Generate embeddings for texts
    /// </summary>
    [HttpPost("embeddings")]
    [ProducesResponseType<EmbeddingResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<EmbeddingResponse>> GenerateEmbeddings(
        [FromBody] EmbeddingRequest request,
        CancellationToken ct = default)
    {
        if (request.Texts.Length == 0)
        {
            return BadRequest(new { error = "At least one text is required" });
        }

        if (request.Texts.Length > 100)
        {
            return BadRequest(new { error = "Maximum 100 texts per request" });
        }

        var result = await _embeddingService.GenerateEmbeddingsAsync(request, ct);
        return Ok(result);
    }

    /// <summary>
    /// RAG query for retrieving relevant learning content
    /// </summary>
    [HttpPost("rag/query")]
    [ProducesResponseType<RAGQueryResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<RAGQueryResponse>> QueryRAG(
        [FromBody] RAGQueryRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Query))
        {
            return BadRequest(new { error = "Query is required" });
        }

        var result = await _ragService.QueryAsync(request, ct);
        return Ok(result);
    }

    /// <summary>
    /// Index a concept for RAG retrieval
    /// </summary>
    [HttpPost("rag/index")]
    [Authorize(Roles = "admin,curriculum")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> IndexConcept(
        [FromBody] IndexConceptRequest request,
        CancellationToken ct = default)
    {
        await _ragService.IndexConceptAsync(request.ConceptId, request.Title, request.Content, request.Tags, ct);
        return NoContent();
    }

    /// <summary>
    /// Health check for AI services
    /// </summary>
    [HttpGet("health")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<object>> HealthCheck(CancellationToken ct = default)
    {
        // Could check embedding service, LLM, vector DB connectivity
        return Ok(new { status = "ok", service = "domain-ai", timestamp = DateTime.UtcNow });
    }
}

public sealed record IndexConceptRequest(
    string ConceptId,
    string Title,
    string Content,
    string[] Tags
);