using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Os
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class StaleController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }
}
