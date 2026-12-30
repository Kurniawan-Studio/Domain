using Domain.Api.Models;
using Domain.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Domain.Api.Controllers;

[ApiController]
[Route("api/v1")]
[Authorize]
public class LearningController : ControllerBase
{
    private readonly ILearningEngine _engine;

    public LearningController(ILearningEngine engine) => _engine = engine;

    private Guid GetUserId()
    {
        var sub = User.FindFirst("sub")?.Value ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        return Guid.Parse(sub!);
    }

    [HttpGet("health")]
    [AllowAnonymous]
    public IActionResult Health()
    {
        return Ok(new
        {
            status = "ok",
            service = "domain-api-csharp",
            version = "1.0.0",
            persistence = "postgresql"
        });
    }

    [HttpGet("tracks")]
    public async Task<ActionResult<IReadOnlyList<TrackSummaryDto>>> ListTracks()
    {
        var tracks = await _engine.ListTracksAsync(GetUserId());
        return Ok(new { tracks });
    }

    [HttpGet("tracks/{track}")]
    public async Task<ActionResult<TrackDetailDto>> GetTrack(string track)
    {
        var detail = await _engine.GetTrackAsync(GetUserId(), track);
        return detail == null ? NotFound(new ErrorResponse($"Track '{track}' not found")) : Ok(detail);
    }

    [HttpGet("tracks/{track}/topics/{topic}")]
    public async Task<ActionResult<TopicDetailDto>> GetTopic(string track, string topic)
    {
        var detail = await _engine.GetTopicAsync(GetUserId(), track, topic);
        return detail == null ? NotFound(new ErrorResponse($"Topic '{topic}' not found or locked")) : Ok(detail);
    }

    [HttpPost("tracks/{track}/select")]
    public async Task<ActionResult<TrackSummaryDto>> SelectTrack(string track)
    {
        try
        {
            var summary = await _engine.SelectTrackAsync(GetUserId(), track);
            return Ok(summary);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new ErrorResponse(ex.Message));
        }
    }

    [HttpGet("concepts")]
    public async Task<ActionResult<IReadOnlyList<ConceptDetailDto>>> ListConcepts()
    {
        var concepts = await _engine.ListConceptsAsync(GetUserId());
        return Ok(new { concepts });
    }

    [HttpGet("concepts/{id}")]
    public async Task<ActionResult<ConceptDetailDto>> GetConcept(string id)
    {
        var detail = await _engine.GetConceptAsync(GetUserId(), id);
        return detail == null ? NotFound(new ErrorResponse($"Concept '{id}' not found")) : Ok(detail);
    }

    [HttpPost("concepts/{id}/introduce")]
    public async Task<ActionResult<ConceptDetailDto>> IntroduceConcept(string id)
    {
        var detail = await _engine.IntroduceConceptAsync(GetUserId(), id);
        return detail == null ? NotFound(new ErrorResponse($"Concept '{id}' not found")) : Ok(detail);
    }

    [HttpPost("concepts/{id}/attempts")]
    public async Task<ActionResult<AttemptOutcomeDto>> SubmitAttempt(string id, [FromBody] AttemptRequest request)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        try
        {
            var outcome = await _engine.SubmitAttemptAsync(GetUserId(), id, request.Answer);
            return Ok(outcome);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new ErrorResponse(ex.Message));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ErrorResponse(ex.Message));
        }
    }

    [HttpPost("goal")]
    public async Task<ActionResult<GoalOutcomeDto>> SetGoal([FromBody] GoalRequest request)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        try
        {
            var outcome = await _engine.SetGoalAsync(GetUserId(), request.Objective);
            return Ok(outcome);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new ErrorResponse(ex.Message));
        }
    }

    [HttpGet("progress")]
    public async Task<ActionResult<object>> GetProgress()
    {
        var summary = await _engine.GetProgressSummaryAsync(GetUserId());
        return Ok(summary);
    }
}