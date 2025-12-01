# GitHub PR 智能摘要助手

一款无需构建的 Chrome 扩展，在 GitHub 的 Compare/PR 页面自动分析统一 diff，生成规范化的 PR 标题与描述，支持预览与一键填充。

## 功能特性

- 自动抓取页面对应的 `.diff` 文本并解析文件增删统计
- 分片总结 + 结构化汇总，避免超长输入造成截断
- 生成包含 `feat/fix/chore` 等类型与范围的标题
- 描述采用「变更概览、变更细节、兼容性与风险、测试与验证、影响范围与后续计划」结构
- 弹窗支持配置 `Base URL`、`API Key`、`Model`、`输入上限`，可预览或一键填充到表单

## 安装

- 克隆或下载本项目源码
- 打开 `chrome://extensions`，开启「开发者模式」
- 点击「加载已解压的扩展程序」，选择项目根目录

## 使用步骤

- 打开 GitHub 的 `Compare` 或 `Pull Request` 页面
- 点击浏览器工具栏的扩展图标，打开弹窗
- 在弹窗中设置 `Base URL`、`API Key`、`Model`、`输入上限`
- 点击「生成预览」查看生成的标题与描述
- 点击「生成并填入」将内容自动写入 PR 标题与正文输入框

## 配置说明

- Base URL：默认 `https://api.siliconflow.cn/v1/chat/completions`
- API Key：仅保存在本地浏览器存储中（`chrome.storage.local`/`localStorage`），见 `utils.js:27-34`
- Model：如 `moonshotai/Kimi-K2-Instruct-0905`
- 输入上限：控制 diff 片段聚合的字符上限（默认 28000），影响分片分组，见 `utils.js:60-84`

## 权限

- `storage`、`tabs`、`scripting`：用于保存配置与注入脚本，见 `manifest.json:13`
- 站点权限：`https://api.siliconflow.cn/*` 与 `*://*/*`，用于调用模型与访问 GitHub 页面，见 `manifest.json:14-17`
- 内容脚本：在 GitHub Compare/PR 页注入 `utils.js` 与 `content.js`，见 `manifest.json:18-29`

## 工作原理

- 地址解析与 diff 拉取：构造 `.diff` 链接并抓取文本，见 `content.js:3-9` 与 `utils.js:99-105`
- 分片与提示词：按输入上限分组，逐组生成文件要点，见 `content.js:34-41`、`content.js:61-71`
- 最终汇总：根据概览与要点生成 JSON（`title`/`description`），见 `content.js:44-52`、`content.js:72-75`
- 表单填充：将结果写入 PR 标题与正文输入框，见 `content.js:77-81`
- 弹窗与后台通信：弹窗触发 `preview/apply`，后台定位活动标签并与页面通信，见 `popup.js:38-51`、`popup.js:53-66`、`background.js:29-41`

## 弹窗操作

- 保存设置：读取并写入本地配置，见 `popup.js:15-25`
- 生成预览：不修改页面，仅返回生成结果，见 `popup.js:38-51`
- 生成并填入：将生成结果写入表单，见 `popup.js:53-66`

## 常见问题

- 生成失败：确认当前是 GitHub 的 Compare/PR 页面，检测逻辑见 `background.js:1-11`
- 后台不可用：在扩展管理页点击「重新加载」扩展后重试
- 未获取到 diff：在 Compare 页才能获取到 `.diff`，否则返回通用占位文案，见 `content.js:61-66`

## 隐私与安全

- 密钥仅保存在本地浏览器存储，不会上传到除了你配置的模型接口以外的任何第三方
- 扩展的网络请求仅用于向你配置的模型接口发送提示与接收结果，见 `content.js:11-31`

## 目录结构

- `manifest.json`：扩展声明与权限
- `background.js`：与活动标签通信、脚本注入
- `content.js`：拉取 diff、调用模型、填充表单
- `utils.js`：配置读写、diff 解析、分组、DOM 交互
- `popup.html`/`popup.js`：配置与操作入口

## 开发提示

- 修改任意文件后在 `chrome://extensions` 中点击「重新加载」扩展
- 若修改了 `manifest.json`，建议移除后重新加载

## 免责声明

- 生成的标题与描述需由开发者自行审阅与调整，本扩展不保证内容的绝对正确性
