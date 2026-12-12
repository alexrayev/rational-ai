###############################################################################
# Rational AI Enterprise — Root Multi-Tenant AWS Infrastructure (Terraform)
# Provisions:
#   1. Shared Control & Data Plane: EKS (JDK 21 Virtual Threads), RDS PostgreSQL 17
#      (Forced RLS), OpenSearch Domain (Hybrid Vector + BM25), & S3 Artifact Store
#   2. Per-Tenant Isolation Module: Customer-Managed KMS Keys (BYOK/Envelope),
#      Tenant-Scoped IAM Policies, and Optional Dedicated OpenSearch Indices
###############################################################################

terraform {
  required_version = ">= 1.9.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.35"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "rational-ai-enterprise"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

variable "aws_region" {
  type        = string
  default     = "us-east-1"
  description = "Primary AWS deployment region"
}

variable "environment" {
  type        = string
  default     = "prod"
  description = "Deployment environment (dev, staging, prod)"
}

variable "vpc_id" {
  type        = string
  description = "Target VPC ID with private and database subnets"
}

variable "private_subnet_ids" {
  type        = list(string)
  description = "Private subnets for EKS worker nodes and OpenSearch"
}

variable "database_subnet_ids" {
  type        = list(string)
  description = "Isolated subnets for RDS PostgreSQL 17 Multi-AZ"
}

variable "tenants" {
  type = map(object({
    tier                 = string # STANDARD | PRO | ENTERPRISE
    dedicated_index      = bool
    customer_kms_key_arn = optional(string) # Optional external BYOK key ARN
  }))
  default = {
    "acme-corp" = {
      tier            = "ENTERPRISE"
      dedicated_index = true
    }
    "globex-dev" = {
      tier            = "PRO"
      dedicated_index = false
    }
  }
  description = "Map of onboarded enterprise tenants for cryptographic & index isolation"
}

# 1. Core Shared Multi-Tenant Data & Compute Modules
module "eks_cluster" {
  source             = "./modules/eks"
  environment        = var.environment
  vpc_id             = var.vpc_id
  private_subnet_ids = var.private_subnet_ids
}

module "rds_postgres" {
  source                 = "./modules/rds-postgres17"
  environment            = var.environment
  vpc_id                 = var.vpc_id
  database_subnet_ids    = var.database_subnet_ids
  eks_node_security_group = module.eks_cluster.node_security_group_id
}

module "opensearch_rag" {
  source                  = "./modules/opensearch"
  environment             = var.environment
  vpc_id                  = var.vpc_id
  private_subnet_ids      = var.private_subnet_ids
  eks_node_security_group = module.eks_cluster.node_security_group_id
}

# 2. Per-Tenant Cryptographic KMS Keys, S3 Prefixes & Dedicated Enterprise Indices
module "tenant_isolation" {
  for_each = var.tenants
  source   = "./modules/tenant-onboarding"

  environment          = var.environment
  tenant_slug          = each.key
  tier                 = each.value.tier
  dedicated_index      = each.value.dedicated_index
  customer_kms_key_arn = each.value.customer_kms_key_arn
  eks_oidc_provider_arn = module.eks_cluster.oidc_provider_arn
  eks_oidc_provider_url = module.eks_cluster.oidc_provider_url
  artifacts_bucket_arn  = module.eks_cluster.artifacts_bucket_arn
}

output "eks_cluster_endpoint" {
  value = module.eks_cluster.cluster_endpoint
}

output "rds_postgres17_endpoint" {
  value = module.rds_postgres.db_instance_endpoint
}

output "opensearch_endpoint" {
  value = module.opensearch_rag.domain_endpoint
}

output "tenant_kms_key_arns" {
  value = { for k, v in module.tenant_isolation : k => v.kms_key_arn }
}
