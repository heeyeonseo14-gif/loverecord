# LOVE RECORD · 更稳定的固定周期 CHAR 调度（可选升级）

## 先说明能力边界

本次版本修正了 CHAR 的固定时间轴：同一聊天的 15 分钟计划会沿着原计划时刻持续推进，不再因为一次 AI 生成较慢而把后续时间整体往后漂；失败时保留到期时间，下一轮继续重试；运行太晚时跳过已经错过的时段，不会一次补发多轮。

GitHub Actions 免费巡检仍保留为备用执行器，但 GitHub 官方明确说明 schedule 触发可能延迟或漏掉，最短间隔为 5 分钟。因此仅靠 GitHub Actions，不能保证每 15 分钟准点执行。

本目录增加了可选 Cloud Run HTTP worker。Cloud Scheduler 每分钟请求一次，worker 根据 Firestore 的 `nextDueAt` 判断哪些 CHAR 到期；这比 GitHub schedule 更适合固定周期。Cloud Scheduler 采用 at-least-once 投递，且云端计算、AI 服务和手机通知网络仍可能延迟，所以它也不是秒级硬实时保证。

## 资源与费用

- 需要把 `love-record-0928` 项目关联 Google Cloud Billing，并启用 Cloud Run、Cloud Scheduler 等 API。Firebase Spark 本身不会自动提供 Cloud Run 服务。
- Cloud Scheduler 每个 Billing Account 每月有 3 个免费 job；超出后当前价格为 USD 0.10 / job / 31 天。
- Cloud Run 按实际资源使用量计费，并有请求型免费额度；最终是否收费取决于运行时长、内存、区域和账号剩余免费额度。
- AI API 仍按你选择的模型供应商收费。FCM/Web Push 送达还受手机系统、网络和专注模式影响。

官方说明：
- https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule
- https://docs.github.com/en/actions/how-tos/troubleshoot-workflows
- https://cloud.google.com/scheduler/pricing
- https://cloud.google.com/run/pricing
- https://docs.cloud.google.com/scheduler/docs/overview

## 部署步骤（需要项目拥有者在自己的 Google Cloud 项目执行）

先不要删除 GitHub Actions。部署并验证 Cloud Scheduler 后，原 workflow 可以继续作为备用；两边同时触发时，Firestore 事务锁会避免同一聊天并发生成同一轮。

### 1. 启用 API

```bash
gcloud config set project love-record-0928
gcloud services enable run.googleapis.com cloudscheduler.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iamcredentials.googleapis.com firestore.googleapis.com fcm.googleapis.com
```

### 2. 建立 Cloud Run 执行身份

```bash
gcloud iam service-accounts create lr-char-worker --display-name="LOVE RECORD CHAR Worker"
```

将以下最小必要角色授予该执行身份：

```bash
gcloud projects add-iam-policy-binding love-record-0928 \
  --member="serviceAccount:lr-char-worker@love-record-0928.iam.gserviceaccount.com" \
  --role="roles/datastore.user"

gcloud projects add-iam-policy-binding love-record-0928 \
  --member="serviceAccount:lr-char-worker@love-record-0928.iam.gserviceaccount.com" \
  --role="roles/firebasecloudmessaging.admin"
```

### 3. 保存 iOS Web Push VAPID 私钥

只在 Secret Manager 保存私钥，不要写入仓库、Dockerfile 或前端文件：

```bash
printf '%s' '替换成你现有的 LR_WEBPUSH_VAPID_PRIVATE_KEY' | gcloud secrets create lr-webpush-vapid-private-key --data-file=-

gcloud secrets add-iam-policy-binding lr-webpush-vapid-private-key \
  --member="serviceAccount:lr-char-worker@love-record-0928.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

如果 Secret 已经存在，使用 `gcloud secrets versions add` 增加新版本，而不是重复创建。

### 4. 从仓库根目录部署 Cloud Run

把 `LR_WEBPUSH_VAPID_PUBLIC_KEY` 换成当前前端配置对应的公钥：

```bash
gcloud run deploy lr-char-worker \
  --source . \
  --region asia-southeast1 \
  --service-account=lr-char-worker@love-record-0928.iam.gserviceaccount.com \
  --no-allow-unauthenticated \
  --memory=512Mi \
  --cpu=1 \
  --timeout=15m \
  --set-env-vars=LR_RUNNER_SOURCE=cloud-scheduler,LR_WEBPUSH_VAPID_PUBLIC_KEY=替换成你的VAPID公钥 \
  --set-secrets=LR_WEBPUSH_VAPID_PRIVATE_KEY=lr-webpush-vapid-private-key:latest
```

部署后复制 Cloud Run service URL，后文记作 `SERVICE_URL`。

### 5. 建立 Cloud Scheduler 调用身份

```bash
gcloud iam service-accounts create lr-char-scheduler --display-name="LOVE RECORD CHAR Scheduler"

gcloud run services add-iam-policy-binding lr-char-worker \
  --region asia-southeast1 \
  --member="serviceAccount:lr-char-scheduler@love-record-0928.iam.gserviceaccount.com" \
  --role="roles/run.invoker"
```

### 6. 每分钟巡检一次

```bash
gcloud scheduler jobs create http lr-char-every-minute \
  --location=asia-southeast1 \
  --schedule="* * * * *" \
  --time-zone="Etc/UTC" \
  --uri="SERVICE_URL/run" \
  --http-method=POST \
  --oidc-service-account=lr-char-scheduler@love-record-0928.iam.gserviceaccount.com \
  --oidc-token-audience="SERVICE_URL" \
  --attempt-deadline=600s \
  --max-retry-attempts=3
```

把 `SERVICE_URL` 替换为第 4 步复制的完整 URL（例如 `https://...run.app`），不要带尾部 `/`。Cloud Scheduler 通过 OIDC 身份调用 Cloud Run；Cloud Run 必须保持 `--no-allow-unauthenticated`。

## 验证

1. 在 Cloud Scheduler 页面点「Run now」，确认执行返回成功。
2. 在 Cloud Run Logs 查看 `Background runner started: source=cloud-scheduler`。
3. CHAR 到期时，日志应出现 `scheduledAt`、`generatedAt`、`scheduleLagMs`、`nextDueAt`。
4. Firestore `users/{uid}/background/settings` 会记录 `lastWorkerCheckAt` 和 `lastWorkerSource`。
5. 只有生成、消息写入和设备推送分别成功后，才算完成一轮。不要把 Cloud Scheduler 的 HTTP 成功单独当成通知已送达。

如不准备开启 Google Cloud Billing，继续使用 GitHub Actions 即可，但请接受它不是准点调度器。
