# 万物粉碎机

[手机在线试玩](https://crusher-7xi.pages.dev/)或双击 `index.html` 在本地体验西瓜动态粉碎原型，无需安装依赖。[15 秒无声演示](output/previews/watermelon-drops.mp4)依次展示两次正中投放、一次偏左投放。

- 点击料斗投放，或从底栏拖动西瓜到料斗上方后松手。一次处理一个西瓜。
- 左键清空机器，中键暂停或继续。粉碎时点右键切换慢放，空载时点右键投放选中的物品。
- 键盘支持回车投放、左右方向键控制、空格暂停、H 切换界面、数字 1–6 选物品。其他五种物品仍为静态展示。

浏览器和微信小游戏共用 Canvas 2D。微信开发者工具导入项目根目录，配置中的游客 AppID 仅作占位。微信入口已做模拟接口检查，未验证真机性能和声音。

`minigame/rollers.js` 负责刀盘的旋转投影。`minigame/crush.js` 根据落点、碰撞和刀齿相位计算咬合位置，再生成裂缝、碎块和汁滴。外壳分离与吞入采用分阶段动画，未模拟完整软体和流体。负载表为演示值。见 [素材提示词](output/imagegen/scene-prompts.md) 和 [最初概念图](output/imagegen/crusher-watermelon.png)。

运行 `node --test tests/*.cjs` 检查投放差异、重复投放、状态控制和屏幕适配。
