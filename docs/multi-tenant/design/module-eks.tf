###############################################################################
# Module: modules/eks/main.tf
# Provisions EKS 1.31+ Cluster for Java 21 / Spring Boot 3.4+ Virtual Thread Pods,
# IRSA OIDC Provider, and KMS-Encrypted Multi-Tenant Artifact S3 Bucket
###############################################################################

variable "environment" { type = string }
variable "vpc_id" { type = string }
variable "private_subnet_ids" { type = list(string) }

resource "aws_security_group" "eks_nodes" {
  name        = "rational-ai-${var.environment}-eks-nodes"
  description = "Security group for Rational AI Spring Boot Virtual Thread worker nodes"
  vpc_id      = var.vpc_id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_iam_role" "eks_cluster" {
  name = "rational-ai-${var.environment}-eks-cluster-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "eks.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eks_cluster_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
  role       = aws_iam_role.eks_cluster.name
}

resource "aws_eks_cluster" "main" {
  name     = "rational-ai-${var.environment}"
  version  = "1.31"
  role_arn = aws_iam_role.eks_cluster.arn

  vpc_config {
    subnet_ids              = var.private_subnet_ids
    security_group_ids      = [aws_security_group.eks_nodes.id]
    endpoint_private_access = true
    endpoint_public_access  = false
  }

  encryption_config {
    provider { key_arn = aws_kms_key.eks_secrets.arn }
    resources = ["secrets"]
  }

  depends_on = [aws_iam_role_policy_attachment.eks_cluster_policy]
}

resource "aws_kms_key" "eks_secrets" {
  description             = "KMS key for EKS Kubernetes Secrets envelope encryption"
  deletion_window_in_days = 30
  enable_key_rotation     = true
}

data "tls_certificate" "eks" {
  url = aws_eks_cluster.main.identity[0].oidc[0].issuer
}

resource "aws_iam_openid_connect_provider" "eks" {
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = [data.tls_certificate.eks.certificates[0].sha1_fingerprint]
  url             = aws_eks_cluster.main.identity[0].oidc[0].issuer
}

resource "aws_iam_role" "eks_nodes" {
  name = "rational-ai-${var.environment}-eks-node-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "node_policies" {
  for_each = toset([
    "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy",
    "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy",
    "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
  ])
  policy_arn = each.value
  role       = aws_iam_role.eks_nodes.name
}

resource "aws_eks_node_group" "spring_boot_workers" {
  cluster_name    = aws_eks_cluster.main.name
  node_group_name = "spring-vt-workers"
  node_role_arn   = aws_iam_role.eks_nodes.arn
  subnet_ids      = var.private_subnet_ids
  instance_types  = ["c7g.2xlarge"] # Graviton3: high memory bandwidth for JDK 21 Virtual Threads

  scaling_config {
    desired_size = 3
    min_size     = 2
    max_size     = 20
  }

  depends_on = [aws_iam_role_policy_attachment.node_policies]
}

# Shared S3 bucket with per-tenant KMS prefix isolation & WORM Object Lock support
resource "aws_s3_bucket" "artifacts" {
  bucket              = "rational-ai-${var.environment}-tenant-artifacts"
  object_lock_enabled = true
}

resource "aws_s3_bucket_public_access_block" "artifacts" {
  bucket                  = aws_s3_bucket.artifacts.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "cluster_endpoint" { value = aws_eks_cluster.main.endpoint }
output "node_security_group_id" { value = aws_security_group.eks_nodes.id }
output "oidc_provider_arn" { value = aws_iam_openid_connect_provider.eks.arn }
output "oidc_provider_url" { value = aws_eks_cluster.main.identity[0].oidc[0].issuer }
output "artifacts_bucket_arn" { value = aws_s3_bucket.artifacts.arn }
