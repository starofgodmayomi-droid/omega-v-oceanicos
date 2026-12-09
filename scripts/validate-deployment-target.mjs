#!/usr/bin/env node

const environment = process.env.RELEASE_ENV || 'staging';
const target = {
  provider: process.env.DEPLOY_PROVIDER || '',
  region: process.env.AWS_REGION || '',
  cluster: process.env.ECS_CLUSTER || '',
  service: process.env.ECS_SERVICE || '',
  healthUrl: process.env.EXPECTED_HEALTH_URL || '',
  rollbackOwner: process.env.ROLLBACK_OWNER || '',
};

function fail(message) {
  console.error(`DEPLOYMENT_BOUNDARY_INVALID: ${message}`);
  process.exit(1);
}

if (!['staging', 'production'].includes(environment)) {
  fail(`RELEASE_ENV must be staging or production, received ${environment || 'unset'}`);
}

if (environment === 'production') {
  const required = [
    ['DEPLOY_PROVIDER', target.provider],
    ['AWS_REGION', target.region],
    ['ECS_CLUSTER', target.cluster],
    ['ECS_SERVICE', target.service],
    ['EXPECTED_HEALTH_URL', target.healthUrl],
    ['ROLLBACK_OWNER', target.rollbackOwner],
  ];
  const missing = required.filter(([, value]) => !value.trim()).map(([name]) => name);
  if (missing.length > 0) {
    fail(`production requires explicit ${missing.join(', ')}`);
  }
  if (target.provider !== 'aws-ecs') {
    fail(`production DEPLOY_PROVIDER must be aws-ecs, received ${target.provider}`);
  }
  if (!/^https:\/\//.test(target.healthUrl)) {
    fail('production EXPECTED_HEALTH_URL must use https://');
  }
}

console.log(
  JSON.stringify(
    {
      status: 'VERIFIED',
      environment,
      deployment: 'STAGED_ONLY',
      target:
        environment === 'production'
          ? {
              provider: target.provider,
              region: target.region,
              cluster: target.cluster,
              service: target.service,
              healthUrl: target.healthUrl,
              rollbackOwner: target.rollbackOwner,
            }
          : null,
      limitations: [
        'provider-specific publish remains operator-controlled',
        'this gate validates target declaration and does not deploy or prove runtime health',
      ],
    },
    null,
    2,
  ),
);
