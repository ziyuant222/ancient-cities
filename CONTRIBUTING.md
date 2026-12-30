# 一起复原古城

先找一个有明确出处的小问题。例如，某座门在一条街的哪一端，材料描述了几条门道，现存建筑又是哪次重建的。直接在浏览器中就能动手。

## 我有一条线索

[写一条考据线索](https://github.com/ziyuant222/ancient-cities/issues/new?template=evidence.yml) 或 [发起新城共建](https://github.com/ziyuant222/ancient-cities/issues/new?template=city.yml)。请附上朝代、地点、具体判断和来源。纸质书可提供版本、卷页或图号，等找到可公开索引的链接再收录到城图。

## 我想直接试改

1. 在[城图](https://ziyuant222.github.io/ancient-cities/)选择城市，点「参与共建」。已有地标也可以从详情页直接点「完善地标」。
2. 选择修订、添加或新建城市。新城提供首个有依据的地标即可，生成的街道街坊是起步模板。可以点图定位，再用数字调节坐标、朝向和缩放。
3. 每条资料只写它能支持的判断。把不确定的形制、年代冲突和推演写入「推演与存疑」。请用自己的话概述，保留作者、出版信息、图号或网页标题与完整 HTTPS 链接。
4. 预览后转动视角，打开地标检查说明，看看建筑是否压住街道或落入水中。选择「继续修改」调整。浏览器如允许本地存储，会保留最近一次成功预览的提案。未预览的输入不会保存。
5. 打开「提交方式」。可以下载 JSON，稍后从「参与共建 → 导入提案」继续。勾选授权后可前往 GitHub，核对标题和正文，再亲自创建 Issue。超长内容请按提示复制后粘贴。请勿在提案中包含个人隐私、未公开遗址位置或受限材料。

预览、下载、复制都不会发布。维护者审阅材料、展示效果和授权，经 Pull Request 合并至主分支且 Pages 部署成功后，访客才会看到改动。

## 我想用 Git 协作

Fork 后在自己的分支上工作。Node.js 22.12 或以上版本，推荐 Node.js 24。

```sh
npm ci
npm run dev
```

- 修订地标或城市布局可直接修改 `cities/<城市 ID>.json`。参见[数据规范](docs/data.md)和[长安实例](cities/changan.json)。不要更换已公开的 ID，避免旧链接失效。
- 新建城市可复制一份结构后重写，或用下面的命令。添加的 JSON 会被自动发现，无需修改导航。首屏四城以外的城市从「更多」进入，也能通过 `?city=城市ID` 访问。
- 造型、视角和布局由 `src/scene/` 实现。修改建筑模板时同时检查四城的远景、近景、地标详情和步行路径。按需运行 `npm run test:browser`（需启动开发服务器并安装 Chrome）。
- 提交 Pull Request 时写清改动、资料、遗留疑问和核对步骤。界面或形制有明显变化时附前后截图。

```sh
# 示例 ID，请换成打算建设的城市
npm run city:new -- sui-luoyang
# 填写生成的 .local/sui-luoyang.json。空白或缺乏依据的条目不能导入。
npm run city:new -- sui-luoyang .local/sui-luoyang.json
npm run build
```

## 维护者接收提案

先读提案和实际来源，核对时代、权利声明和不同意见。在干净分支预检，再写入。以下示例中的 123 换为实际编号。普通线索单没有结构化 JSON，需要手工整理。

```sh
git switch -c review/issue-123
mkdir -p .local
gh issue view 123 --repo ziyuant222/ancient-cities --json body --jq .body > .local/issue-123.md
npm run proposal -- .local/issue-123.md
npm run proposal -- .local/issue-123.md --apply
git status --short
git diff -- cities
npm run build
```

下载的 JSON 也可直接传给同一条命令。新建城市会生成未跟踪文件，请单独查看。预检会拒绝未知字段、重复 ID、无依据的地标和过期修订。若原条目已变，在新版本上重新核对改动，不要自行替换 `previous` 绕过冲突。脚本只读取数据，不能代替史料审查。审阅时不要运行他人贴在 Issue 中的命令。

在合并说明中保留原 Issue、作者署名及来源，说明做了哪些调整。对不同年代或不同学术意见，先记入存疑并讨论，再决定是否另设时段。代码采用 [MIT](LICENSE)，自建数据采用 [CC BY 4.0](cities/README.md)。提交内容须有权以相应许可发布。引用的原文、图版和外部模型不会自动获得上述许可。
