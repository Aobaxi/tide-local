# Tide · 本地 AI 工作台

把笔记、提示词和本地问答放在一个工作区里。选一份资料提问，回复下方可以展开模型实际收到的原文片段，再把有用的回答存成笔记。

**[下载 Windows 源码包（ZIP）](https://github.com/Aobaxi/tide-local/releases/download/v1.0.0/tide-local.zip)** · [校验值与版本说明](https://github.com/Aobaxi/tide-local/releases/tag/v1.0.0)

仅使用笔记时，安装 Node.js 24，解压后在含 package.json 的目录依次运行 npm ci 和 npm start，打开 http://127.0.0.1:18436/ 。首次安装依赖需要联网。文件导入另需 Python，本地问答另需 Ollama 和模型。

面向 Windows 单人使用。界面由 Node.js 在本机提供，浏览器访问 `http://127.0.0.1:18436/`。不装模型也能使用项目、搜索、收藏、笔记和提示词。

## 启动并启用文件导入

建议使用 Node.js 24、Python 3.12 和近期版本的 Edge 或 Chrome。在仓库根目录运行下列命令。

```powershell
npm ci
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm start
```

打开 [本地工作台](http://127.0.0.1:18436/)。按 Ctrl+C 停止服务。初次使用会看到可编辑的阅读笔记模板和提示词示例。「个人设置」里可以修改称呼、回复偏好和外观。

只使用笔记和提示词时，可以跳过 Python 安装。文件导入需要 Python，PDF 还需要 pypdf。程序优先使用环境变量 `TIDE_PYTHON` 指定的解释器，其次使用仓库内的虚拟环境，最后尝试 PATH 中的 `python`。

## 本地问答

安装 [Ollama](https://ollama.com/download/windows)，在首次使用前下载模型。

```powershell
ollama pull qwen2.5:3b
```

模型固定为 Qwen 2.5 3B。Tide 按需在独立的本机端口启动 Ollama，一次生成一条回复，空闲约 90 秒后关闭该子进程。仓库不含模型权重。模型文件和程序版本需由使用者自行管理。

非默认安装时，在启动 Tide 的终端里按需设置以下环境变量。

| 变量 | 用途 |
| --- | --- |
| `TIDE_OLLAMA` | 指定 ollama.exe 的完整路径。默认在当前用户的 LocalAppData 下查找 Programs/Ollama/ollama.exe。 |
| `OLLAMA_MODELS` | 指向包含 manifests 和 blobs 的模型目录。默认使用用户目录下的 .ollama/models。 |
| `TIDE_PAUSE_APPS` | 填写逗号分隔的进程文件名。发送问题时检测到其中任意程序正在运行，就暂停本次推理。默认留空。 |

用一条笔记就能检查引用效果。新建笔记并写入“读书会周五在 317 室举行”，选择「引用到对话」，提问“读书会在哪个房间？”。核对答复后展开「本次引用」，检查原文是否准确。

## 导入与检索

- 支持 TXT、Markdown、CSV、常见代码文本、DOCX 和含文字层的 PDF。每个文件最多 16 MiB，正文最多 18 万字符。扫描件请先做文字识别。
- 每次可附四份资料，问题最多 1,700 个字符。长文在浏览器里按问题关键词的匹配情况选段。相关内容可能遗漏，「本次引用」只说明哪些片段发给了模型。
- Ctrl+K 搜索内容，Esc 退出弹层。笔记和对话可以导出 Markdown，个人设置中可以导出工作区 JSON。

## 存储与边界

工作区明文保存在 `data/workspace.json`。每次覆盖已有内容前，旧版本压缩到 `data/history/` 并回读校验。历史不会自动清理，删除条目后旧版本可能仍保留原文。草稿和外观偏好也使用浏览器的本地存储。服务对单次工作区保存设置了 36 MiB 上限。

服务仅绑定 IPv4 回环地址，适合可信的单人电脑。没有多用户账号或数据加密。请勿将端口转发到局域网或公网。不要提交工作区、导出备份、模型文件或日志。

## 测试

安装好上面的 Node.js 和 Python 依赖后运行 `npm test`。测试在随机端口和独立临时目录中运行，检查页面资源、示例笔记、保存冲突、历史回读、模型缺失提示及 TXT、DOCX、PDF 导入。测试只使用合成文档，无需安装 Ollama。实际问答按上面的读书会示例另行检查。

## 项目结构

| 文件 | 职责 |
| --- | --- |
| `server.cjs` | 本机 HTTP、版本检查和工作区快照 |
| `engine.cjs` | Ollama 子进程和流式回复 |
| `read.py` | 从标准输入读取附件并输出正文 |
| `public/chat.js` | 资料选段、对话上下文和停止生成 |
| `public/content.js` | 初始笔记和内置助手 |
| `Tide.pyw` | 可选的 Windows 后台启动器，默认不打开浏览器 |

海岸插画和助手图案由 ImageGen 生成。界面图标从已安装的 Lucide 依赖按需组装，Markdown 渲染使用 marked 和 DOMPurify。第三方组件与模型各自适用其发布条款。
