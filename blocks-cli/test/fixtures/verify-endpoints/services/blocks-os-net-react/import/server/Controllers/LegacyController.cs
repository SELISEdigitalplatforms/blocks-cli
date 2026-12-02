using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class LegacyController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }
}
