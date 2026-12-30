# 凯学长个人站

纯静态站点,无构建步骤。本地预览:`python3 -m http.server`。
404.html 用根路径引用资源,需部署在域名根目录。
微信二维码:图片放到 `img/wechat-qr.jpg`,再取消 index.html 里对应那行注释。

子目录(`*-app/`、`tianque/`、`wenxian/`、其余应用目录)是在线预览的构建产物,不要手改。
来自私有仓库的应用在临时副本里构建:AI SDK 换成离线桩,不带任何密钥。
天阙行用原工程 `网页版/tools/public.py` 生成(去掉版权未核实的配乐)。

## 分类项目页

`projects.html` 列出按类目分的小项目,演示版在 `lab/<名字>/`(外壳 index.html + 构建产物 app.html)。
源码来自 AI Studio 导出;依赖 Gemini 的应用一律换成本地示例实现,不含任何密钥。
