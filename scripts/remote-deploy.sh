#!/usr/bin/env bash
# Shared by deploy-backend.sh and deploy-frontend.sh: source it, then call deploy_service.
# Expects ECR_REGISTRY, AWS_REGION, AWS_PROFILE and EC2_INSTANCE to be set.

REMOTE_DIR="/home/ec2-user/go-watchtower"
REMOTE_COMPOSE="docker compose -f docker-compose.prod.yml"
DEPLOY_TIMEOUT_SECONDS="${DEPLOY_TIMEOUT_SECONDS:-600}"

# Pulls and restarts one compose service on EC2, then waits until it is healthy.
# Returns non-zero if any remote step fails or the outcome is still unknown at the timeout.
deploy_service() {
  local service="$1" command_id status deadline

  command_id=$(aws ssm send-command \
    --instance-ids "$EC2_INSTANCE" \
    --document-name "AWS-RunShellScript" \
    --parameters "commands=[
      'set -eu',
      'export HOME=/root',
      'cd ${REMOTE_DIR}',
      'aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_REGISTRY}',
      '${REMOTE_COMPOSE} pull -q ${service}',
      '${REMOTE_COMPOSE} up -d --wait --wait-timeout 120 ${service} || { docker logs --tail 50 go-watchtower-${service}; exit 1; }',
      'docker ps --filter name=go-watchtower-${service}'
    ]" \
    --region "$AWS_REGION" \
    --profile "$AWS_PROFILE" \
    --comment "Deploy ${service}" \
    --output text \
    --query "Command.CommandId")

  echo "==> Waiting for EC2 (command ${command_id})"
  deadline=$((SECONDS + DEPLOY_TIMEOUT_SECONDS))
  status="Pending"
  while ((SECONDS < deadline)); do
    sleep 3
    # The invocation is not visible right after send-command.
    status=$(remote_invocation "$command_id" "Status" 2>/dev/null) || status="Pending"
    case "$status" in
      Pending | InProgress | Delayed) ;;
      *) break ;;
    esac
  done

  remote_invocation "$command_id" "StandardOutputContent" || true
  if [[ "$status" != "Success" ]]; then
    remote_invocation "$command_id" "StandardErrorContent" >&2 || true
    echo "==> ERROR: ${service} deploy ended with status ${status}" >&2
    return 1
  fi
  echo "==> ${service} is up and healthy."
}

remote_invocation() {
  aws ssm get-command-invocation \
    --command-id "$1" \
    --instance-id "$EC2_INSTANCE" \
    --region "$AWS_REGION" \
    --profile "$AWS_PROFILE" \
    --output text \
    --query "$2"
}
