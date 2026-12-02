using Microsoft.AspNetCore.Mvc;

namespace Api.Tests.Controllers.Os
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class FakeController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }
}
