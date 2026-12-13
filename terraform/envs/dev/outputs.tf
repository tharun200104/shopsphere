output "vpc_id" {
  description = "ID of the VPC"
  value       = module.network.vpc_id
}

output "public_subnet_ids" {
  description = "IDs of the public subnets"
  value       = module.network.public_subnet_ids
}

output "private_subnet_ids" {
  description = "IDs of the private subnets"
  value       = module.network.private_subnet_ids
}

output "alb_security_group_id" {
  description = "Security group ID for the load balancer"
  value       = module.network.alb_security_group_id
}

output "app_security_group_id" {
  description = "Security group ID for the app tier"
  value       = module.network.app_security_group_id
}

output "db_security_group_id" {
  description = "Security group ID for the database"
  value       = module.network.db_security_group_id
}

output "ecr_repository_urls" {
  description = "ECR repository URLs by name"
  value       = { for name, repo in aws_ecr_repository.app : name => repo.repository_url }
}

output "github_actions_role_arn" {
  description = "IAM role that GitHub Actions assumes to push images"
  value       = aws_iam_role.github_ecr_push.arn
}