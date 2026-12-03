using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Os
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class HiddenController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }
}
