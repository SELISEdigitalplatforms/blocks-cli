using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class BuildController : ControllerBase
    {
        [HttpGet("repos-list")]
        public IActionResult ReposList() => Ok();
    }
}
