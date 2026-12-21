# 万物粉碎机

双击 `index.html` 即可在本地体验，无需安装依赖。[逐口粉碎演示](output/previews/watermelon-bites.mp4)展示正中投放和偏左投放，第二次包含慢放。录像无声。也可查看 [Cloudflare 已发布版本](https://crusher-7xi.pages.dev/)。

- 点击料斗投放，或从底栏拖动西瓜到料斗上方后松手。一次处理一个西瓜。
- 左键清空机器，中键暂停或继续。粉碎时点右键切换慢放，空载时点右键投放选中的物品。
- 键盘支持回车投放、左右方向键控制、空格暂停、H 切换界面、数字 1–6 选物品。其他五种物品仍为静态展示。

浏览器和微信小游戏共用 Canvas 2D。微信开发者工具导入项目根目录，配置中的游客 AppID 仅作占位。微信入口已做模拟接口检查，未验证真机性能和声音。

`minigame/rollers.js` 和 `minigame/crush.js` 共用刀齿投影坐标。西瓜按横向位置记录瓜皮与果肉各自的剩余轮廓。刀齿接触后先剥皮再挖走果肉，撕下的大块跟随刀齿卷入。落点和刀轴转角会影响每一口的位置。模型使用二维截面近似材料破坏，未模拟完整软体和流体。负载表为演示值。见 [素材提示词](output/imagegen/scene-prompts.md) 和 [最初概念图](output/imagegen/crusher-watermelon.png)。

运行 `node --test tests/*.cjs` 检查投放差异、重复投放、状态控制和屏幕适配。
