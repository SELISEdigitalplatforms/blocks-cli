using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers.Data
{
    [ApiController]
    [Route("[controller]")]
    public class FilesController : ControllerBase
    {
        [HttpGet("GetFile/{id}")]
        public IActionResult GetFile(string id) => Ok(id);
    }
}
