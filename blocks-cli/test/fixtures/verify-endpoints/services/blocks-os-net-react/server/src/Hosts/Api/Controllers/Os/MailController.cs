using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Os
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MailController : ControllerBase
    {
        [HttpPost]
        public IActionResult Save() => Ok();

        [HttpPost]
        public IActionResult Send() => Ok();
    }
}
