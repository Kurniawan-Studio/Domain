using Domain.Api.Models;
using Domain.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Domain.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _auth;

    public AuthController(IAuthService auth) => _auth = auth;

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] AuthRequest request)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var result = await _auth.LoginAsync(request.Email, request.Password);
        if (result == null)
            return Unauthorized(new ErrorResponse("Email atau kata sandi salah"));

        return Ok(result);
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponseDto>> Register([FromBody] RegisterRequest request)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        if (request.Password.Length < 8)
            return BadRequest(new ErrorResponse("Kata sandi minimal 8 karakter"));

        var result = await _auth.RegisterAsync(request.Name, request.Email, request.Password);
        if (result == null)
            return Conflict(new ErrorResponse("Email sudah terdaftar"));

        return Created("", result);
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponseDto>> Refresh([FromBody] RefreshRequest request)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var result = await _auth.RefreshAsync(request.RefreshToken);
        if (result == null)
            return Unauthorized(new ErrorResponse("Refresh token tidak valid atau kedaluwarsa"));

        return Ok(result);
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request)
    {
        await _auth.RevokeRefreshTokenAsync(request.RefreshToken);
        return NoContent();
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<UserDto>> Me()
    {
        var userId = GetUserId();
        if (!userId.HasValue) return Unauthorized();

        var user = await _auth.GetMeAsync(userId.Value);
        return user == null ? NotFound() : Ok(user);
    }

    private Guid? GetUserId()
    {
        var sub = User.FindFirst("sub")?.Value ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        return Guid.TryParse(sub, out var id) ? id : null;
    }
}