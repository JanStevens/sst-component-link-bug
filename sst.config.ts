/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    const stage = input?.stage

    return {
      name: 'sst-debug-test',
      removal: stage === 'production' ? 'retain' : 'remove',
      protect: ['production'].includes(stage),
      home: 'aws',
      providers: {
        aws: {
          // SST does not ship with the latest version
          version: '6.83.2',
          region: 'eu-west-1',
        },
      },
    }
  },
  async run() {
    // Publish functions, makes it easier to keep track of changes
    $transform(aws.lambda.Function, (args) => {
      args.publish = true
    })

    $transform(sst.aws.Function, (args) => {
      args.memory ??= '1024 MB'
      args.timeout ??= '30 seconds'
      args.architecture ??= 'arm64'
      args.runtime ??= 'nodejs22.x'
      args.environment = {
        NODE_OPTIONS: '--enable-source-maps',
        ...args.environment,
      }
      args.logging = {
        retention: '3 months',
        ...args.logging,
      }
      args.nodejs = {
        minify: $app.stage === 'production',
        sourcemap: $app.stage !== 'production',
        ...args.nodejs,
      }
    })

    sst.Linkable.wrap(aws.cloudwatch.EventBus, (resource) => ({
      properties: {
        arn: resource.arn,
        name: resource.name,
      },
      include: [
        sst.aws.permission({
          actions: ['events:PutEvents'],
          resources: [resource.arn],
        }),
      ],
    }))

    sst.Linkable.wrap(aws.sns.Topic, (resource) => ({
      properties: {
        arn: resource.arn,
        name: resource.name,
      },
      include: [
        sst.aws.permission({
          actions: ['sns:Publish'],
          resources: [resource.arn],
        }),
      ],
    }))

    sst.Linkable.wrap(aws.sqs.Queue, (resource) => ({
      properties: {
        arn: resource.arn,
        name: resource.name,
        url: resource.url,
      },
      include: [
        sst.aws.permission({
          actions: ['sqs:ReceiveMessage', 'sqs:SendMessage', 'sqs:DeleteMessage'],
          resources: [resource.arn],
        }),
      ],
    }))

    // Load in infra
    const appName = `${$app.name}-${$app.stage}`

    const sendSlackAlertTopic = new aws.sns.Topic('SendSlackAlert', {
      name: `${appName}-send-slack-alert`,
    })

    const generalDlq = new aws.sqs.Queue('GeneralDeadLetterQueue', {
      name: `${appName}-general-dlq`,
      fifoQueue: false,
      messageRetentionSeconds: 1209600,
    })

    const slackNotifierLambda = new sst.aws.Function('EcsDeploymentSlackNotifier', {
      name: `${appName}-ecs-deployment-slack-notifier`,
      handler: 'functions/notifier.handler',
      memory: '512 MB',
      link: [generalDlq, sendSlackAlertTopic],
    })

    new aws.lambda.FunctionEventInvokeConfig(`EcsDeploymentSlackNotifierInvokeConfig`, {
      functionName: slackNotifierLambda.name,
      maximumRetryAttempts: 2,
      destinationConfig: {
        onFailure: { destination: generalDlq.arn },
      },
    })
  },
})
