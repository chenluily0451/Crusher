# 万物粉碎机

第一阶段是竖屏静态画面预览。[在线体验](https://crusher-7xi.pages.dev/) 或双击 `index.html` 本地查看，无需安装依赖。

- 点击刀齿或按回车，循环查看空载、待粉碎和西瓜咬合画面。
- 点击底栏或按 1–6 选择物品。西瓜以外的物品只有待粉碎画面。
- 左右机械键对应清空和展示所选物品的最后一帧。按中间键或空格隐藏界面，再点任意位置恢复。

浏览器和微信入口共用 `minigame/scene.js` 的 Canvas 2D 绘制逻辑。微信开发者工具导入项目根目录，配置使用游客 AppID 占位。未完成微信真机验证。

空载机身和物品图集由内置 ImageGen 生成，见 [素材提示词](output/imagegen/scene-prompts.md)。咬合画面复用[概念图](output/imagegen/crusher-watermelon.png)中间的粉碎区域。负载数值仅作演示。刀轴运动、实时碰撞和破碎留待后续开发。

运行 `node --test tests/*.cjs` 检查场景切换、点击区域和屏幕适配。
