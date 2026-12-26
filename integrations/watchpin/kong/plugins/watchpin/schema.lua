local typedefs = require "kong.db.schema.typedefs"
local function digest()
  return { type = "string", required = true, len_eq = 64, match = "^[0-9a-f]+$" }
end
return {
  name = "watchpin",
  fields = {
    { protocols = typedefs.protocols_http },
    { consumer = typedefs.no_consumer },
    { config = { type = "record", fields = {
      { approved = digest() },
      { observed = digest() },
      { inspected = { type = "integer", required = true, gt = 0 } },
    } } },
  },
}
