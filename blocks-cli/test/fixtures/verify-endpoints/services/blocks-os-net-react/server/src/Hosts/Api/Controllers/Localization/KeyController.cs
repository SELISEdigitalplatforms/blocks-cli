using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Localization
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class KeyController : ControllerBase
    {
        [HttpPost]
        public IActionResult Gets() => Ok();
    }
}
