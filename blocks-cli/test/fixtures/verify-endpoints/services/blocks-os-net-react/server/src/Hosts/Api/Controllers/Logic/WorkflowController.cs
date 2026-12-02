using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Logic
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class WorkflowController : ControllerBase
    {
        [HttpGet]
        public IActionResult GetAll() => Ok();
    }
}
