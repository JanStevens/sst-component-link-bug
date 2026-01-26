// export * from './sqs'
// export * from './sns'
// export * from './lambda'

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

export {}