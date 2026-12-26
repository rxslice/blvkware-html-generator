ngx={time=function() return 900000 end}
kong={ctx={shared={}},log={notice=function() end}}
local p=dofile("kong/plugins/watchpin/handler.lua")
for _,case in ipairs({{899999,"a","unchanged"},{899999,"b","changed"},{1,"b","unknown"},{900001,"a","unknown"}}) do
  p:access({approved=string.rep("a",64),observed=string.rep(case[2],64),inspected=case[1]})
  assert(kong.ctx.shared.watchpin==case[3])
end
assert(loadfile("kong/plugins/watchpin/schema.lua"))
print("Kong handler checks passed")
