variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-south-1"
}

variable "project" {
  description = "Project name"
  type        = string
  default     = "shopsphere"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "github_owner" {
  description = "GitHub username or organisation that owns the repository"
  type        = string
  default     = "tharun200104"
}

variable "github_owner_id" {
  description = "Numeric GitHub ID of the owner (appears in the OIDC sub claim)"
  type        = string
  default     = "144824525"
}

variable "github_repo" {
  description = "GitHub repository name"
  type        = string
  default     = "shopsphere"
}

variable "github_repo_id" {
  description = "Numeric GitHub ID of the repository (appears in the OIDC sub claim)"
  type        = string
  default     = "1494110291"
}

variable "ecr_keep_images" {
  description = "Number of images to keep in each ECR repository"
  type        = number
  default     = 5
}