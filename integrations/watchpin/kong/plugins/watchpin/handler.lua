-- One plugin per public remote MCP route. Observation only.
local Watchpin = { VERSION = "0.1.0", PRIORITY = 5 }
function Watchpin:access(conf)
  local age = ngx.time() - conf.inspected
  local state = "unchanged"
  if age < 0 or age > 604800 then
    state = "unknown"
  elseif conf.approved ~= conf.observed then
    state = "changed"
  end
  kong.ctx.shared.watchpin = state
  if state ~= "unchanged" then kong.log.notice("watchpin=", state) end
end
return Watchpin
