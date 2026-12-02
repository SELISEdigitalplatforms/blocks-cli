using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Data
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class HealthController : ControllerBase
    {
        [HttpGet("~/api/Health/Ping")]
        public IActionResult Ping() => Ok();
    }
}
