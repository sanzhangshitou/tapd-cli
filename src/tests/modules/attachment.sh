#!/usr/bin/env bash
# attachment 模块测试
# 依赖：STORY_ID
echo "### attachment"
run "attachment list"      attachment list      workspaceid="$WS" limit=3
run "attachment by-entity" attachment by-entity workspaceid="$WS" entry-id="$STORY_ID"

ASSET_PNG="$DIR/assets/tapd-logo.png"

# upload-image → 获取 image_path → get-image
IMG_JSON=$("$NODE" "$CLI" attachment upload-image workspaceid="$WS" file="$ASSET_PNG" 2>/dev/null)
echo "$IMG_JSON"
IMAGE_PATH=$(echo "$IMG_JSON" | "$NODE" -e "
  const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
  console.log((d.data&&d.data.image_src) || '');
")
echo "✅ attachment upload-image → image_path=$IMAGE_PATH"
echo "---"
[ -n "$IMAGE_PATH" ] || { echo "❌ attachment upload-image 未返回 image_path" >&2; exit 1; }
run "attachment get-image" attachment get-image workspaceid="$WS" image-path="$IMAGE_PATH"

# upload-image-base64
run "attachment upload-image-base64" attachment upload-image-base64 workspaceid="$WS" \
  base64-data="$(base64 -w0 "$ASSET_PNG")" type=story_custom_field entry-id="$STORY_ID"

# upload → 获取 attachment_id → download → 验证 URL 可直接下载
ATT_JSON=$("$NODE" "$CLI" attachment upload workspaceid="$WS" \
  file="$ASSET_PNG" type=story entry-id="$STORY_ID" 2>/dev/null)
echo "$ATT_JSON"
ATT_ID=$(echo "$ATT_JSON" | "$NODE" -e "
  const raw=require('fs').readFileSync('/dev/stdin','utf8');
  const lines=raw.split('\n');
  let buf='',depth=0,started=false;
  for(const l of lines){for(const c of l){if(c==='{'){depth++;started=true}if(c==='}')depth--;}if(started)buf+=l+'\n';if(started&&depth===0)break;}
  try{const d=JSON.parse(buf.trim());console.log((d.data&&d.data.Attachment&&d.data.Attachment.id)||'');}catch(e){console.log('');}
")
echo "✅ attachment upload → id=$ATT_ID"
echo "---"
[ -n "$ATT_ID" ] || { echo "❌ attachment upload 未返回 attachment id" >&2; exit 1; }

ATT_DL_JSON=$("$NODE" "$CLI" attachment download workspaceid="$WS" id="$ATT_ID" 2>/dev/null)
echo "$ATT_DL_JSON"
ATT_DL_URL=$(echo "$ATT_DL_JSON" | "$NODE" -e "
  const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
  console.log((d.data&&d.data.Attachment&&d.data.Attachment.download_url)||'');
")
echo "✅ attachment download → url=$ATT_DL_URL"
echo "---"
[ -n "$ATT_DL_URL" ] || { echo "❌ attachment download 未返回 download_url" >&2; exit 1; }

# 验证 download_url 可直接下载（salt+time 签名，无需登录态）
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$ATT_DL_URL" 2>/dev/null)
echo "▶ attachment download_url HTTP=$HTTP_CODE"
[ "$HTTP_CODE" = "200" ] || { echo "❌ attachment download_url 不可访问 HTTP=$HTTP_CODE" >&2; exit 1; }
echo "✅ attachment download_url 可直接下载"
echo "---"

# document list
echo "### document"
run "document list" document list workspaceid="$WS" limit=3
