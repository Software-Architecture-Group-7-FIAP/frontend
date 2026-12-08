# Front e API no mesmo endereco: sem CORS, e o mesmo build serve hml e prod.
# /                                         -> S3
# /{os,billing,execution}-service/*, /auth/* -> API Gateway, com o prefixo do ambiente
locals {
  api_paths = ["os-service/*", "billing-service/*", "execution-service/*", "auth/*"]
}

data "aws_ssm_parameter" "gateway_url" {
  name = "/auto-shop/platform/gateway-url"
}

data "aws_ssm_parameter" "certificate_arn" {
  name = "/auto-shop/platform/certificate-arn"
}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_but_host" {
  name = "Managed-AllViewerExceptHostHeader"
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = var.name
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# As rotas do Angular nao existem no bucket: tudo que nao e arquivo abre o index.
resource "aws_cloudfront_function" "spa" {
  name    = "${var.name}-spa"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = <<-EOT
    function handler(event) {
      const request = event.request;
      const isFile = request.uri.split('/').pop().includes('.');
      return isFile ? request : Object.assign({}, request, { uri: '/index.html' });
    }
  EOT
}

resource "aws_cloudfront_response_headers_policy" "site" {
  name = var.name

  security_headers_config {
    # 'unsafe-inline' so em estilo: o Angular injeta o CSS dos componentes.
    content_security_policy {
      content_security_policy = "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; style-src 'self' 'unsafe-inline'"
      override                = true
    }

    content_type_options {
      override = true
    }

    frame_options {
      frame_option = "DENY"
      override     = true
    }

    referrer_policy {
      referrer_policy = "no-referrer"
      override        = true
    }

    strict_transport_security {
      access_control_max_age_sec = 31536000
      override                   = true
    }
  }
}

# Pagina HTML vinda da API (ex.: Swagger) nao executa script no endereco do front, onde fica o token.
# Sem override: as paginas do billing-service mantem a CSP delas. O Swagger abre pelo dominio da API.
resource "aws_cloudfront_response_headers_policy" "api" {
  name = "${var.name}-api"

  security_headers_config {
    content_security_policy {
      content_security_policy = "default-src 'none'; frame-ancestors 'none'"
      override                = false
    }

    content_type_options {
      override = true
    }

    strict_transport_security {
      access_control_max_age_sec = 31536000
      override                   = true
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  for_each = var.domains

  enabled             = true
  is_ipv6_enabled     = true
  comment             = "${var.name} ${each.key}"
  default_root_object = "index.html"
  aliases             = [each.value]
  price_class         = "PriceClass_All"

  origin {
    origin_id                = "site"
    domain_name              = aws_s3_bucket.site[each.key].bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  origin {
    origin_id   = "api"
    domain_name = trimprefix(data.aws_ssm_parameter.gateway_url.insecure_value, "https://")
    origin_path = "/${each.key}"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  default_cache_behavior {
    target_origin_id           = "site"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.site.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.spa.arn
    }
  }

  dynamic "ordered_cache_behavior" {
    for_each = local.api_paths

    content {
      path_pattern               = ordered_cache_behavior.value
      target_origin_id           = "api"
      allowed_methods            = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
      cached_methods             = ["GET", "HEAD"]
      viewer_protocol_policy     = "https-only"
      compress                   = true
      cache_policy_id            = data.aws_cloudfront_cache_policy.disabled.id
      origin_request_policy_id   = data.aws_cloudfront_origin_request_policy.all_but_host.id
      response_headers_policy_id = aws_cloudfront_response_headers_policy.api.id
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = data.aws_ssm_parameter.certificate_arn.insecure_value
    minimum_protocol_version = "TLSv1.2_2021"
    ssl_support_method       = "sni-only"
  }
}

output "cname_targets" {
  description = "Destino do CNAME de cada endereco, no Registro.br."
  value       = { for env, domain in var.domains : domain => aws_cloudfront_distribution.site[env].domain_name }
}
