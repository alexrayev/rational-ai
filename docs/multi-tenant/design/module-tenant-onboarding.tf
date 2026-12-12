###############################################################################
# Module: modules/tenant-onboarding/main.tf
# Provisions Per-Tenant Cryptographic Isolation:
#   - Customer-Managed KMS Key (with auto-rotation) or external BYOK key binding
#   - Strict S3 Prefix IAM Policy (s3://bucket/{tenant_slug}/*)
#   - Optional Dedicated OpenSearch Index Config for Enterprise-Tier Tenants
###############################################################################

variable "environment" { type = string }
variable "tenant_slug" { type = string }
variable "tier" { type = string }
variable "dedicated_index" { type = bool }
variable "customer_kms_key_arn" {
  type    = string
  default = null
}
variable "eks_oidc_provider_arn" { type = string }
variable "eks_oidc_provider_url" { type = string }
variable "artifacts_bucket_arn" { type = string }

# Create a dedicated KMS CMK per tenant unless the tenant supplies an external BYOK ARN
resource "aws_kms_key" "tenant_cmk" {
  count                   = var.customer_kms_key_arn == null ? 1 : 0
  description             = "Tenant-isolated KMS key for ${var.tenant_slug} (${var.environment})"
  deletion_window_in_days = 30
  enable_key_rotation     = true

  tags = {
    TenantSlug = var.tenant_slug
    TenantTier = var.tier
  }
}

resource "aws_kms_alias" "tenant_alias" {
  count         = var.customer_kms_key_arn == null ? 1 : 0
  name          = "alias/rational-ai-${var.environment}-${var.tenant_slug}"
  target_key_id = aws_kms_key.tenant_cmk[0].key_id
}

locals {
  effective_kms_arn = coalesce(var.customer_kms_key_arn, try(aws_kms_key.tenant_cmk[0].arn, ""))
  index_name        = var.dedicated_index ? "rai-${var.environment}-${var.tenant_slug}-v1" : "rai-${var.environment}-shared-v1"
}

# Tenant-scoped IAM policy enforcing S3 prefix + KMS encryption context isolation
resource "aws_iam_policy" "tenant_data_boundary" {
  name        = "rational-ai-${var.environment}-${var.tenant_slug}-boundary"
  description = "Enforces S3 prefix and KMS key isolation for tenant ${var.tenant_slug}"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowTenantS3PrefixOnly"
        Effect = "Allow"
        Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:ListBucket"]
        Resource = [
          var.artifacts_bucket_arn,
          "${var.artifacts_bucket_arn}/${var.tenant_slug}/*"
        ]
      },
      {
        Sid      = "AllowTenantKmsKeyOnly"
        Effect   = "Allow"
        Action   = ["kms:Encrypt", "kms:Decrypt", "kms:GenerateDataKey*"]
        Resource = [local.effective_kms_arn]
        Condition = {
          StringEquals = {
            "kms:EncryptionContext:tenant_slug" = var.tenant_slug
          }
        }
      }
    ]
  })
}

# Store tenant routing metadata (KMS ARN, OpenSearch index name, tier) in SSM Parameter Store
# for dynamic pickup by the Spring Boot TenantRoutingService without redeploying pods
resource "aws_ssm_parameter" "tenant_routing_config" {
  name = "/rational-ai/${var.environment}/tenants/${var.tenant_slug}/routing"
  type = "SecureString"
  value = jsonencode({
    tenant_slug     = var.tenant_slug
    tier            = var.tier
    kms_key_arn     = local.effective_kms_arn
    opensearch_index = local.index_name
    dedicated_index = var.dedicated_index
  })
}

output "kms_key_arn" {
  value = local.effective_kms_arn
}

output "opensearch_index_name" {
  value = local.index_name
}
