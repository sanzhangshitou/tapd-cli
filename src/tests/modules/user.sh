#!/usr/bin/env bash
# user 模块测试
echo "### user"
run "user info"       user info
run "user workspaces" user workspaces
run "user members"    user members workspaceid="${TAPD_WORKSPACE_IDS}"
run "user members (fields=user,name,email)" user members workspaceid="${TAPD_WORKSPACE_IDS}" fields=user,name,email
