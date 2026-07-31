#!/usr/bin/env bash
set -e

NODE=${NODE:-node}
CLI=${CLI:-skills/tapd-cli/scripts/tapd-cli.cjs}
WS=${WS:-${TAPD_WORKSPACE_IDS}}
AUTHOR=${TAPD_NPC_ROLE:-chunlinle}

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 加载公共工具函数
source "$DIR/lib.sh"

echo "========================================"
echo "  tapd-cli full smoke tests"
echo "  WS=$WS  AUTHOR=$AUTHOR"
echo "========================================"
echo ""

source "$DIR/modules/user.sh"
source "$DIR/modules/story.sh"       # 输出: STORY_ID STORY2_ID
source "$DIR/modules/bug.sh"         # 输出: BUG_ID
source "$DIR/modules/task.sh"        # 输出: TASK_ID
source "$DIR/modules/comment.sh"     # 依赖: STORY_ID  输出: COMMENT_ID
source "$DIR/modules/iteration.sh"   # 输出: ITER_ID
source "$DIR/modules/wiki.sh"        # 输出: WIKI_ID
source "$DIR/modules/timesheet.sh"   # 依赖: STORY_ID  输出: TSHEET_ID
source "$DIR/modules/testplan.sh"    # 依赖: STORY_ID ITER_ID  输出: TP_ID
source "$DIR/modules/tcase.sh"       # 依赖: TP_ID  输出: TCASE_ID CAT_ID
source "$DIR/modules/attachment.sh"  # 依赖: STORY_ID
source "$DIR/modules/release.sh"     # 输出: RELEASE_ID
source "$DIR/modules/launch.sh"      # 输出: LAUNCH_ID

echo ""
echo "========================================"
echo "  All tests passed ✅"
echo "========================================"
