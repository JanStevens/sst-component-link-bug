# SST Reproduce Error

This project demonstrates a bug in SST where deploying results in a component name conflict error.

## Setup

1. **Prerequisites**
   - Node.js >= 22.17
   - AWS CLI configured with appropriate credentials
   - SST CLI installed globally: `npm install -g sst`

2. **Install Dependencies**
   ```bash
   npm install
   ```

## Deployment

Deploy the project using:

```bash
npm run deploy:staging
```

or

```bash
sst deploy --stage staging
```

## Error

When deploying, SST throws the following error:

```
Error: Component name GeneralDeadLetterQueue is not unique.
    at file:///.sst/platform/src/components/link.ts:65:17
    at new Resource (/node_modules/@pulumi/resource.ts:469:26)
    at new CustomResource (/node_modules/@pulumi/resource.ts:1292:9)
    at new Queue (/node_modules/@pulumi/sqs/queue.ts:293:9)
    at Object.construct (/node_modules/@pulumi/sqs/index.ts:46:24)
    at deserializeProperty (/node_modules/@pulumi/runtime/rpc.ts:798:51)
    at Object.deserializeProperty (/node_modules/@pulumi/runtime/rpc.ts:721:20)
    at resolveOutputs (/node_modules/@pulumi/runtime/resource.ts:1185:33)
    at processTicksAndRejections (node:internal/process/task_queues:105:5)
    at /node_modules/@pulumi/runtime/resource.ts:768:21
```

## Root Cause

The error occurs because:

1. An SQS queue named `GeneralDeadLetterQueue` is created in `infra/index.ts` (line 11)
2. The queue is wrapped with `sst.Linkable.wrap(aws.sqs.Queue, ...)` in `sst.config.ts` (lines 89-101)
3. When the queue is linked to the Lambda function (line 21 in `infra/index.ts`), SST attempts to create a component with the same name, causing a naming conflict

The `sst.Linkable.wrap` mechanism appears to be creating a component with the same name as the original resource, leading to the "Component name GeneralDeadLetterQueue is not unique" error.
