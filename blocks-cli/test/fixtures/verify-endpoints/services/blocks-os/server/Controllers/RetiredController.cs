using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class RetiredController : ControllerBase
    {
        [HttpGet]
        public IActionResult Ping() => Ok();
    }
}
