using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers
{
    [ApiController]
    [Route("iam/[action]")]
    public class IamController : ControllerBase
    {
        [HttpGet]
        public IActionResult GetUsers() => Ok();

        [HttpGet("~/iam/v4/absolute")]
        public IActionResult Absolute() => Ok();
    }
}
