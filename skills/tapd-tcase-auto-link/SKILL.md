---
name: tapd-tcase-auto-link
description: 创建测试用例/测试计划时自动关联当前 TAPD 需求，沉淀标准化 SOP。
---

# 测试用例/计划自动关联需求 SOP

当用户要求「生成测试用例」或「创建测试计划」时，AI 应自动将产物关联到当前 TAPD 需求，无需用户手动指定。

## 前置条件

- 环境变量 `TAPD_ENTRY_TYPE` 已设置为 `stories`（当前在需求上下文中）
- 环境变量 `TAPD_ENTRY_ID` 已设置为当前需求 ID
- 已安装 `tapd-cli` 工具

## SOP 工作流

### 场景 A：用户说「生成测试用例」

**触发词**：生成测试用例 / 创建测试用例 / 写测试用例 / 帮我写用例 / generate test case

**自动执行流程**（逐步完成，中间不询问用户）：

#### 第 1 步：前置检查

```bash
# 确认环境变量就绪
echo "ENTRY_TYPE=$TAPD_ENTRY_TYPE ENTRY_ID=$TAPD_ENTRY_ID"
```

- 若 `TAPD_ENTRY_TYPE` 不为 `stories`：提示用户「当前不在需求上下文中，请先打开需求页面」
- 若 `TAPD_ENTRY_ID` 为空：提示用户「无法获取当前需求 ID，请确认环境变量」
- 前置检查通过后继续

#### 第 2 步：读取需求详情

使用 `cnb-tapd-resource-fetcher` skill 或直接调用 API 获取需求内容：

```bash
# 从环境变量获取 workspace_id（TAPD_WORKSPACE_IDS 的第一项）
tapd-cli story list workspaceid=$TAPD_WORKSPACE_ID id=$TAPD_ENTRY_ID
```

#### 第 3 步：分析需求并生成测试用例

基于需求描述分析测试场景，拆解为结构化测试用例。每条用例应包含：
- `name`：简洁描述测试场景
- `steps`：操作步骤（分步编号）
- `expectation`：预期结果
- `priority`：优先级（高/中/低）
- `type`：用例类型（功能测试/性能测试/安全性测试/其他）

#### 第 4 步：创建测试用例

```bash
tapd-cli tcase add \
  workspaceid=$TAPD_WORKSPACE_ID \
  name="用例名称" \
  priority=高 \
  type=功能测试 \
  steps="1. 步骤一\n2. 步骤二" \
  expectation="预期结果描述" \
  creator=$TAPD_NPC_ROLE
```

多条例用时可使用 `tcase batch-add` 批量创建：

```bash
tapd-cli tcase batch-add \
  workspaceid=$TAPD_WORKSPACE_ID \
  names="用例1,用例2,用例3" \
  category_id=$CATEGORY_ID
```

记录每条用例返回的 ID，用于后续关联。

#### 第 5 步：自动关联用例到需求（关键步骤）

**在创建用例后立即执行关联，不依赖用户追加指令**：

```bash
tapd-cli story add-tcase \
  workspaceid=$TAPD_WORKSPACE_ID \
  story-id=$TAPD_ENTRY_ID \
  tcase-id=ID1,ID2,ID3
```

> ⚠️ 单次最多关联 20 条用例，超过时需分批调用。
> 此步骤为自动化强制步骤，不可跳过。

#### 第 6 步：汇总反馈

向用户汇报：
1. 创建了 N 条测试用例
2. 所有用例已自动关联到当前需求
3. 必要时附带用例链接

---

### 场景 B：用户说「创建测试计划」

**触发词**：创建测试计划 / 生成测试计划 / 新建测试计划

**自动执行流程**：

#### 第 1 步：前置检查（同场景 A）

#### 第 2 步：创建测试计划

```bash
tapd-cli testplan add \
  workspaceid=$TAPD_WORKSPACE_ID \
  name="需求名-测试计划" \
  creator=$TAPD_NPC_ROLE
```

记录返回的测试计划 ID。

#### 第 3 步：自动关联测试计划到需求（关键步骤）

```bash
tapd-cli testplan link-story \
  workspaceid=$TAPD_WORKSPACE_ID \
  id=$TEST_PLAN_ID \
  story-id=$TAPD_ENTRY_ID \
  creator=$TAPD_NPC_ROLE
```

> ⚠️ 此步骤为自动化强制步骤，不可跳过。

#### 第 4 步：汇总反馈

向用户汇报：
1. 测试计划已创建并关联到当前需求
2. 提供测试计划 ID

---

### 场景 C：用户说「生成测试用例并创建测试计划」

**触发词**：生成测试用例并创建测试计划 / 一键生成测试

**合并执行**：先执行场景 A（生成用例 → 关联需求），再执行场景 B（创建计划 → 关联需求 → 关联用例到计划）：

```bash
# 将已创建的用例关联到测试计划
tapd-cli tcase link-plan \
  workspaceid=$TAPD_WORKSPACE_ID \
  tcase-id=$T_CASE_IDS \
  plan-id=$TEST_PLAN_ID
```

最终反馈全部关联关系。

## 关联关系速查表

| 操作 | 命令 | 必填参数 |
|------|------|---------|
| 用例 → 需求 | `tapd-cli story add-tcase` | workspaceid, story-id, tcase-id |
| 计划 → 需求 | `tapd-cli testplan link-story` | workspaceid, id, story-id, creator |
| 用例 → 计划 | `tapd-cli tcase link-plan` | workspaceid, tcase-id, plan-id |

## 使用准则

1. **关联是自动的**：创建完成后立即关联，不等待用户确认
2. **环境变量优先**：需求上下文从 `TAPD_ENTRY_ID` / `TAPD_ENTRY_TYPE` 自动获取
3. **失败重试**：关联失败时重试一次，仍失败则明确告知用户哪条关联失败
4. **批量优化**：多条用例尽量用 `batch-add` + 一次 `add-tcase` 完成
5. **禁止跳过**：除非环境变量缺失导致无法关联，否则必须执行关联步骤
