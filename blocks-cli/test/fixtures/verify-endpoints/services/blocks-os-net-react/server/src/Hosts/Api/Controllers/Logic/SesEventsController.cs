using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Logic
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class SesEventsController : ControllerBase
    {
        [HttpPost("~/logic/SesEvents/Receive")]
        public IActionResult Receive() => Ok();
    }
}
