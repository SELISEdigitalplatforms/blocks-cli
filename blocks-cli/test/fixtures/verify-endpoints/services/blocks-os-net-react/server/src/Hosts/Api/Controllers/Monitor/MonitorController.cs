using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Monitor
{
    [ApiController]
    [Route("[controller]")]
    public class MonitorController : ControllerBase
    {
        [HttpGet("~/api/Monitor/reports")]
        public IActionResult Reports() => Ok();
    }
}
