/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/* The server settings the Server › Settings boards draw: the schema and values as the server sends them. */

export const BOARD_SETTINGS_SCHEMA = {
	"categories": [
		{
			"category": "Server",
			"label": "Application server",
			"help": "Configure the application listener, public address, and built-in TLS.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Server.ListenAddress",
					"type": "string",
					"label": "Listen address",
					"help": "The TCP address for client traffic. Must be host:port. Port 0 is allowed so tests can use a temporary port. In production you normally use a fixed port.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "host:port"
				},
				{
					"path": "Server.PublicURL",
					"type": "string",
					"label": "Public URL",
					"help": "The address browsers use. Proctor builds every URL it shows outside the server from it. Must be an absolute http or https URL with a host, and no credentials, query or fragment. The path must be empty or /. Built-in TLS needs https.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "url"
				},
				{
					"path": "Server.DocumentationURL",
					"type": "string",
					"label": "Documentation URL",
					"help": "Where you publish the Proctor documentation, such as https://docs.example.edu. Each API error's type then links to <DocumentationURL>/problems/<code>. Empty sends about:blank. Must be empty or an absolute http or https URL with no credentials, query or fragment. Needs a restart.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "url"
				},
				{
					"path": "Server.WebappDirectory",
					"type": "string",
					"label": "Webapp directory",
					"help": "The folder that holds the built webapp Proctor serves. Must be a non-empty path with no null byte. A relative path starts from the process working directory.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.TLS.Mode",
					"type": "enum",
					"label": "Mode",
					"help": "How the client listener handles TLS: disabled, static or lets_encrypt.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"allowedValues": [
						"disabled",
						"static",
						"lets_encrypt"
					]
				},
				{
					"path": "Server.TLS.CertificatePEM",
					"type": "string",
					"label": "Certificate PEM",
					"help": "The PEM certificate chain for static TLS.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Server.TLS.Mode",
						"values": [
							"static"
						]
					}
				},
				{
					"path": "Server.TLS.PrivateKeyPEM",
					"type": "string",
					"label": "Private key PEM",
					"help": "The matching PEM private key. This setting is sealed.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Server.TLS.Mode",
						"values": [
							"static"
						]
					}
				},
				{
					"path": "Server.TLS.LetsEncrypt.Email",
					"type": "string",
					"label": "Email",
					"help": "The contact email Proctor gives the ACME account when you choose lets_encrypt.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "email",
					"visibleWhen": {
						"path": "Server.TLS.Mode",
						"values": [
							"lets_encrypt"
						]
					}
				},
				{
					"path": "Server.TLS.LetsEncrypt.AcceptTermsOfService",
					"type": "boolean",
					"label": "Accept terms of service",
					"help": "Your explicit acceptance of the Let's Encrypt Subscriber Agreement. Must be true for lets_encrypt. Proctor never accepts the terms for you.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Server.TLS.Mode",
						"values": [
							"lets_encrypt"
						]
					}
				},
				{
					"path": "Server.TLS.ForwardHTTPToHTTPS",
					"type": "boolean",
					"label": "Forward HTTP to HTTPS",
					"help": "Starts a second, plain HTTP listener for ACME HTTP-01 challenges and redirects to HTTPS. TLS must be turned on. Let's Encrypt needs this set to true.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Server.TLS.HTTPListenAddress",
					"type": "string",
					"label": "HTTP listen address",
					"help": "The address of the second HTTP listener. Must use a port from 1 to 65535, and must differ from Server.ListenAddress when forwarding is on.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "host:port",
					"visibleWhen": {
						"path": "Server.TLS.ForwardHTTPToHTTPS",
						"values": [
							"true"
						]
					}
				},
				{
					"path": "Server.TLS.StrictTransportSecurityMaxAge",
					"type": "duration",
					"label": "Strict transport security Maximum age",
					"help": "The max-age in the Strict-Transport-Security header, which Proctor sends on every response while built-in TLS is on. Must be whole seconds from 0 to 17520h. 0 turns HSTS off. Proctor never sends the header in disabled mode, because the proxy that handles TLS is then responsible for HSTS.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": true,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Server.ReadHeaderTimeout",
					"type": "duration",
					"label": "Read header timeout",
					"help": "The longest Proctor waits to read the request headers. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.ReadTimeout",
					"type": "duration",
					"label": "Read timeout",
					"help": "The longest Proctor waits to read the whole request. For a signed-in streaming upload, Proctor adds the time the route's body limit takes at 64 KiB/s. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.WriteTimeout",
					"type": "duration",
					"label": "Write timeout",
					"help": "The longest Proctor spends writing a response. For streaming uploads and file downloads, Proctor adds the time their declared size takes at 64 KiB/s. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.IdleTimeout",
					"type": "duration",
					"label": "Idle timeout",
					"help": "The longest a keep-alive connection can sit idle. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.ShutdownTimeout",
					"type": "duration",
					"label": "Shutdown timeout",
					"help": "One time budget for the whole shutdown, counted from when shutdown starts. It covers draining HTTP, waiting for serving to end, draining Jobs and WebSocket connections, stopping the metrics listener, sending the last spans, and leaving the cluster cleanly. Each step gets only the time left over, so shutdown never takes longer than this, apart from the final log flush. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Server.MaxHeaderBytes",
					"type": "integer",
					"label": "Maximum header bytes",
					"help": "The largest request headers Proctor accepts. Must be between 1024 and 16777216 bytes.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimum": 1024,
					"maximum": 16777216
				},
				{
					"path": "Server.MaxBodyBytes",
					"type": "integer",
					"label": "Maximum body bytes",
					"help": "The largest request body Proctor accepts on any route. Individual routes can set lower limits. Must be between 1024 and 104857600 bytes.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimum": 1024,
					"maximum": 104857600
				},
				{
					"path": "Server.TrustedProxies",
					"type": "string_list",
					"label": "Trusted proxies",
					"help": "Reverse proxies whose X-Forwarded-For and X-Request-ID headers Proctor accepts, as IP addresses or CIDR prefixes. At most 256 entries. When the list is empty, Proctor trusts no proxy. It treats the connecting address as the client and generates every request ID itself. A proxy you list must overwrite any X-Request-ID the client sent, because Proctor accepts the value the proxy forwards.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				}
			]
		},
		{
			"category": "Metrics",
			"label": "Metrics",
			"help": "Configure the Prometheus listener, its credentials, and scrape limits.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Metrics.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Set to true to start the Prometheus metrics listener on this node.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.ListenAddress",
					"type": "string",
					"label": "Listen address",
					"help": "The address the metrics listener uses. Must be host:port with a port from 1 to 65535. When metrics are on, it must differ from the public address and the HTTP forwarding address.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "host:port"
				},
				{
					"path": "Metrics.BearerToken",
					"type": "string",
					"label": "Bearer token",
					"help": "The secret scrapers must send in the Authorization: Bearer header. If you set it, it must be 32 to 512 bytes long. A listener that isn't on loopback needs it.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"maximumLength": 512
				},
				{
					"path": "Metrics.TLS.CertificateFile",
					"type": "string",
					"label": "Certificate file",
					"help": "Path to the PEM certificate chain for the metrics listener. Set the certificate and private key together.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.TLS.PrivateKeyFile",
					"type": "string",
					"label": "Private key file",
					"help": "Path to the PEM private key for the metrics listener. Protect it as you would any service credential.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.ReadHeaderTimeout",
					"type": "duration",
					"label": "Read header timeout",
					"help": "The longest Proctor waits to read a scrape request's headers. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.ReadTimeout",
					"type": "duration",
					"label": "Read timeout",
					"help": "The longest Proctor waits to read a scrape request. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.WriteTimeout",
					"type": "duration",
					"label": "Write timeout",
					"help": "The longest Proctor spends writing a scrape response. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.IdleTimeout",
					"type": "duration",
					"label": "Idle timeout",
					"help": "The longest a keep-alive connection can sit idle. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.ShutdownTimeout",
					"type": "duration",
					"label": "Shutdown timeout",
					"help": "The most time Proctor allows for stopping the metrics listener. Stopping also ends when the shared Server.ShutdownTimeout budget runs out. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Metrics.MaximumConcurrentScrapes",
					"type": "integer",
					"label": "Maximum concurrent scrapes",
					"help": "How many Prometheus scrapes each node serves at once. Must be between 1 and 32.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 1,
					"maximum": 32
				},
				{
					"path": "Metrics.ProfilingEnabled",
					"type": "boolean",
					"label": "Profiling enabled",
					"help": "Also serves Go runtime profiles under /debug/pprof/ on the metrics listener. Needs Metrics.Enabled and Metrics.BearerToken.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Tracing",
			"label": "Tracing",
			"help": "Configure trace export, sampling, and exporter credentials.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Tracing.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Records OpenTelemetry spans for HTTP routes, store operations and Job runs, and sends them over OTLP/HTTP.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Tracing.EndpointURL",
					"type": "string",
					"label": "Endpoint URL",
					"help": "The full OTLP/HTTP traces URL, usually a collector on the node or its network. Must be an absolute http or https URL with no credentials, query or fragment.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "url"
				},
				{
					"path": "Tracing.SampleRatio",
					"type": "number",
					"label": "Sample ratio",
					"help": "The share of new root traces Proctor records, from 0 to 1. A request that continues a trace from a trusted proxy follows the proxy's sampling decision.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximum": 1
				},
				{
					"path": "Tracing.Headers",
					"type": "map",
					"label": "Headers",
					"help": "HTTP headers sent with every export. This is usually a hosted backend's API key, such as x-honeycomb-team or a Grafana Cloud Authorization value. The values are secrets. Proctor hides them when it shows configuration and never logs them. At most 16 headers. Names must be HTTP tokens and unique regardless of case. They can't be headers the transport controls (Content-Type, Content-Encoding, Content-Length, Host or hop-by-hop headers). Values must not be empty, must be at most 8192 bytes, and can't contain line breaks or leading or trailing whitespace. Needs an https EndpointURL unless the collector is on loopback.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Tracing.ExportTimeout",
					"type": "duration",
					"label": "Export timeout",
					"help": "The deadline for one export request to the collector. Must be positive and at most 1m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Tracing.ShutdownTimeout",
					"type": "duration",
					"label": "Shutdown timeout",
					"help": "How long Proctor has to send buffered spans at shutdown. Sending also stops when the shared Server.ShutdownTimeout budget runs out. Must be positive and at most 1m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Database",
			"label": "Database pool",
			"help": "Configure PostgreSQL connection limits, lifetimes, and timeouts.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Database.MaxOpenConnections",
					"type": "integer",
					"label": "Maximum open connections",
					"help": "The most connections this node's main pool keeps open. Must be at least 2, because migrations hold a lock on their own connection while ordinary work continues.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.MaxIdleConnections",
					"type": "integer",
					"label": "Maximum idle connections",
					"help": "The most idle connections this node keeps. Must be between half of MaxOpenConnections and MaxOpenConnections. A lower limit makes the pool close and reopen connections on every burst of work, and each new connection costs PostgreSQL a backend start and an authentication.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.ConnectionMaxLifetime",
					"type": "duration",
					"label": "Connection Maximum lifetime",
					"help": "The longest a pooled connection lives. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.ConnectionMaxIdleTime",
					"type": "duration",
					"label": "Connection Maximum idle time",
					"help": "The longest a pooled connection can stay idle. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.ControlConnections",
					"type": "integer",
					"label": "Control connections",
					"help": "The size of a second pool that stays open and serves only the serving-node lease, so ordinary load can't delay the renewal that keeps this node serving. Must be between 2 and 4.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.QueryTimeout",
					"type": "duration",
					"label": "Query timeout",
					"help": "The default deadline for ordinary database operations, when the caller doesn't set a shorter one. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.MigrationTimeout",
					"type": "duration",
					"label": "Migration timeout",
					"help": "The deadline for migrations at startup, including waiting for their lock. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Database.SlowOperationThreshold",
					"type": "duration",
					"label": "Slow operation threshold",
					"help": "Logs a slow store operation warning for every store operation that takes at least this long. The warning records only the operation name and how long it took. 0s turns the warning off. Negative values are rejected.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Cache",
			"label": "Cache",
			"help": "Configure local caching or shared Redis caching.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Cache.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "Which cache to use: memory for one process, or redis for disposable state shared across the installation. Memberlist clustering needs redis.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"allowedValues": [
						"memory",
						"redis"
					]
				},
				{
					"path": "Cache.Namespace",
					"type": "string",
					"label": "Namespace",
					"help": "A prefix that keeps this installation's cache keys apart. Must be 1 to 128 ASCII letters, numbers, dots, underscores or hyphens. Use a different value for each installation that shares a Redis server.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Memory.MaxEntries",
					"type": "integer",
					"label": "Maximum entries",
					"help": "The most entries the memory cache keeps. Must be between 1 and 1000000.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Memory.MaxBytes",
					"type": "integer",
					"label": "Maximum bytes",
					"help": "The most key and encoded value bytes the memory cache keeps. Must be between 1048576 and 1073741824. The cache's own overhead comes on top.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Memory.MaxCounters",
					"type": "integer",
					"label": "Maximum counters",
					"help": "The most sign-in rate limit counters the memory cache keeps live, counted separately from the entry and byte limits. Proctor never evicts a counter to make room, so a flood of new usernames can't wipe out another account's limit. While every slot holds an open window, Proctor refuses new sign-in and recovery attempts as temporarily unavailable until windows close. Must be between 1 and 1000000.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Redis.Addresses",
					"type": "string_list",
					"label": "Addresses",
					"help": "One or more Redis addresses for the redis cache. Each entry must be host:port. You need at least one.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "host:port",
					"visibleWhen": {
						"path": "Cache.Backend",
						"values": [
							"redis"
						]
					}
				},
				{
					"path": "Cache.Redis.Username",
					"type": "string",
					"label": "Username",
					"help": "The Redis ACL username. If you use one, treat it as a credential.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Redis.Password",
					"type": "string",
					"label": "Password",
					"help": "The Redis password. It is a secret, so set it through a protected environment override if you can.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Redis.Database",
					"type": "integer",
					"label": "Database",
					"help": "The Redis database number. Must be zero or greater. Rely on the namespace, not this number, to keep installations apart.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Redis.TLS",
					"type": "boolean",
					"label": "TLS",
					"help": "Turns on TLS for Redis connections.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Cache.Redis.ConnectTimeout",
					"type": "duration",
					"label": "Connect timeout",
					"help": "The longest Proctor waits to connect to Redis. Must be greater than zero.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Cluster",
			"label": "Cluster",
			"help": "Configure the installation-wide transport and Memberlist discovery.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Cluster.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "How nodes talk to each other: local for a single node, or memberlist for an installation with several nodes.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"allowedValues": [
						"local",
						"memberlist"
					]
				},
				{
					"path": "Cluster.Memberlist.BindAddress",
					"type": "string",
					"label": "Bind address",
					"help": "The local address that receives Memberlist traffic. Must be host:port with a port from 1 to 65535. A public or unspecified address needs you to set AllowPublicBind as well.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "host:port",
					"visibleWhen": {
						"path": "Cluster.Backend",
						"values": [
							"memberlist"
						]
					}
				},
				{
					"path": "Cluster.Memberlist.EncryptionKey",
					"type": "string",
					"label": "Encryption key",
					"help": "The primary key that encrypts Memberlist traffic. Required with the memberlist backend. It must be standard base64 that decodes to 16, 24 or 32 bytes. Secret.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Cluster.Memberlist.DecryptionKeys",
					"type": "string_list",
					"label": "Decryption keys",
					"help": "Up to eight unique older Memberlist keys that Proctor still accepts during a rotation. Each follows the same base64 and length rules, and must differ from the primary.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Cluster.Memberlist.SeedAddresses",
					"type": "string_list",
					"label": "Seed addresses",
					"help": "Up to 32 host:port peers that a node contacts to join the cluster. Entries must be valid, and distinct enough for the layout you plan.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "host:port",
					"visibleWhen": {
						"path": "Cluster.Backend",
						"values": [
							"memberlist"
						]
					}
				},
				{
					"path": "Cluster.Memberlist.DiscoveryTTL",
					"type": "duration",
					"label": "Discovery TTL",
					"help": "How long a discovery record lasts. Must be at least 3s.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Cluster.Memberlist.DiscoveryHeartbeat",
					"type": "duration",
					"label": "Discovery heartbeat",
					"help": "How often a node refreshes its discovery record. Must be greater than zero and less than half of DiscoveryTTL.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Cluster.Memberlist.AllowPublicBind",
					"type": "boolean",
					"label": "Allow public bind",
					"help": "Confirms that you mean to use a public or unspecified bind address. It doesn't make a public gossip listener safe. Restrict access to it at the network edge.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				}
			]
		},
		{
			"category": "Mail",
			"label": "Mail",
			"help": "Configure mail delivery, its sender identity, and message protection.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Mail.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Turns on transactional mail. Proctor checks the encryption keys even while mail is off, so a broken key rotation can't go unnoticed.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "How mail is sent. The only accepted value is smtp.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"allowedValues": [
						"smtp"
					]
				},
				{
					"path": "Mail.FromAddress",
					"type": "string",
					"label": "From address",
					"help": "The sender address on the envelope and the message. When mail is on, it must be one plain email address. Use a domain your SMTP service is allowed to send for.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"format": "email"
				},
				{
					"path": "Mail.FromName",
					"type": "string",
					"label": "From name",
					"help": "The sender name people see. When mail is on, it can't contain unsafe control characters.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SupportAddress",
					"type": "string",
					"label": "Support address",
					"help": "The address that message footers tell people to contact with questions, such as an IT service desk. When it is empty, footers tell people to contact the institution by name. If you set it, it must be one plain email address. Proctor also publishes it in public discovery, so hosted pages can show it as the support contact to people who aren't signed in.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.DisplayTimezone",
					"type": "string",
					"label": "Display timezone",
					"help": "An IANA time zone, such as Africa/Lagos, or empty for UTC. Proctor uses it to write dates and times in messages for people who haven't chosen their own time zone. Exam sitting messages are fixed once for every recipient and always use this zone.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.Address",
					"type": "string",
					"label": "Address",
					"help": "The SMTP server, as host:port. The default points to a local mail catcher for development.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "host:port",
					"visibleWhen": {
						"path": "Mail.Backend",
						"values": [
							"smtp"
						]
					}
				},
				{
					"path": "Mail.SMTP.ServerName",
					"type": "string",
					"label": "Server name",
					"help": "Overrides the server name Proctor checks the TLS certificate against. Leave it empty only when the SMTP host name is already the right name to check.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.LocalName",
					"type": "string",
					"label": "Local name",
					"help": "The name Proctor sends in SMTP EHLO or HELO. When empty, the transport uses its usual local name. Control characters are rejected.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.Security",
					"type": "string",
					"label": "Security",
					"help": "How the connection is protected: none, starttls or tls. SMTP with authentication needs starttls or tls. Use none only for local development on a protected machine.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.Username",
					"type": "string",
					"label": "Username",
					"help": "The SMTP username. Required when Authentication isn't none.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"visibleWhen": {
						"path": "Mail.Backend",
						"values": [
							"smtp"
						]
					}
				},
				{
					"path": "Mail.SMTP.Password",
					"type": "string",
					"label": "Password",
					"help": "The SMTP password. It is a secret, so set it through a protected environment override if you can. It must be empty when authentication is none.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"visibleWhen": {
						"path": "Mail.Backend",
						"values": [
							"smtp"
						]
					}
				},
				{
					"path": "Mail.SMTP.Authentication",
					"type": "string",
					"label": "Authentication",
					"help": "How Proctor signs in to the SMTP server: none, auto, plain or login. Any value other than none needs a username and an encrypted connection.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.Timeout",
					"type": "duration",
					"label": "Timeout",
					"help": "The deadline for SMTP network operations. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.MessageIDDomain",
					"type": "string",
					"label": "Message ID domain",
					"help": "The domain Proctor puts in the Message-ID values it generates. Must not be empty, and can't contain whitespace, @ or control characters. Use a stable domain your installation controls.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SMTP.MaxMessageBytes",
					"type": "integer",
					"label": "Maximum message bytes",
					"help": "The largest message Proctor sends, once encoded. Must be between 1024 and 104857600 bytes. This is a safety limit. It doesn't mean your SMTP service accepts messages that large.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimum": 1024,
					"maximum": 104857600
				},
				{
					"path": "Mail.SMTP.MaxRecipients",
					"type": "integer",
					"label": "Maximum recipients",
					"help": "The most recipients in one send. Must be between 1 and 1000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SecretSealing.EncryptionKey",
					"type": "string",
					"label": "Encryption key",
					"help": "The primary AES-256 key for encrypting new mail secrets. It must be standard base64 that decodes to exactly 32 bytes. Required when mail is on, and whenever you have older keys listed. Secret.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Mail.SecretSealing.DecryptionKeys",
					"type": "string_list",
					"label": "Decryption keys",
					"help": "Up to eight unique older AES-256 keys that Proctor uses to read older secrets during a rotation. Each is a 32-byte key in standard base64, and must differ from the primary.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "VFS",
			"label": "File storage",
			"help": "Configure the local or S3-compatible backend that stores files.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "VFS.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "Where file bytes are stored: local or s3. A Memberlist cluster can't use local, because every node must see the same files.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"allowedValues": [
						"local",
						"s3"
					]
				},
				{
					"path": "VFS.Local.Root",
					"type": "string",
					"label": "Root",
					"help": "The root folder for the local backend. Must be a non-empty path with no null byte. A relative path starts from the process working directory. Back up this folder in step with PostgreSQL, using your normal procedures.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "VFS.Backend",
						"values": [
							"local"
						]
					}
				},
				{
					"path": "VFS.S3.Endpoint",
					"type": "string",
					"label": "Endpoint",
					"help": "The address of the S3-compatible service. Required for the s3 backend. It can't contain control characters. Write it in the form the S3 client expects.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"format": "host:port",
					"visibleWhen": {
						"path": "VFS.Backend",
						"values": [
							"s3"
						]
					}
				},
				{
					"path": "VFS.S3.AccessKey",
					"type": "string",
					"label": "Access key",
					"help": "The static S3 access key ID Proctor gives the client. Set it together with its secret, unless the storage service is meant to allow anonymous access. Once filled in, treat it as a credential.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "VFS.S3.SecretKey",
					"type": "string",
					"label": "Secret key",
					"help": "The S3 secret access key. It is a secret, so use a protected environment override or credentials from your workload's platform if you can.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "VFS.S3.SessionToken",
					"type": "string",
					"label": "Session token",
					"help": "The session token for temporary credentials. Secret. Rotate it together with the access credentials it belongs to.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "VFS.S3.Bucket",
					"type": "string",
					"label": "Bucket",
					"help": "The bucket that holds Proctor's files. Required for s3. Must not be empty, and can't contain / or control characters.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "VFS.Backend",
						"values": [
							"s3"
						]
					}
				},
				{
					"path": "VFS.S3.Prefix",
					"type": "string",
					"label": "Prefix",
					"help": "Optional. A key prefix inside the bucket. It can't contain control characters. Use a separate prefix when you share a bucket.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "VFS.S3.Region",
					"type": "string",
					"label": "Region",
					"help": "The region Proctor gives the S3-compatible client. Whether it can be empty depends on the storage service.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "VFS.S3.Secure",
					"type": "boolean",
					"label": "Secure",
					"help": "When true, Proctor connects to the S3-compatible service securely. Keep it on, except on development infrastructure that you have deliberately isolated.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				}
			]
		},
		{
			"category": "FileContent",
			"label": "File content",
			"help": "Configure how the server processes uploaded file content.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "FileContent.MaximumConcurrentOperations",
					"type": "integer",
					"label": "Maximum concurrent operations",
					"help": "How many expensive checks and renditions each node runs at once. Must be greater than zero. Raise it only after you measure CPU, memory, storage, and the load on services further down the line.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Authentication",
			"label": "Authentication",
			"help": "Configure sign-in, credentials, sessions, and external identity providers.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Authentication.Bootstrap.Secret",
					"type": "string",
					"label": "Secret",
					"help": "The credential that protects the one-time public setup route. If you set it, it must be 32 to 512 bytes, with no control characters and no leading or trailing whitespace. Secret. Set a known value through private standard input before setup.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"maximumLength": 512
				},
				{
					"path": "Authentication.Bootstrap.DevelopmentMode",
					"type": "boolean",
					"label": "Development mode",
					"help": "Restricts development mode to literal loopback addresses in both Server.ListenAddress and Server.PublicURL. Database-backed startup uses the stored setup secret in either mode.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.MaximumConcurrentOperations",
					"type": "integer",
					"label": "Maximum concurrent operations",
					"help": "How many expensive password hashes and checks each node runs at once. Must be greater than zero. Size it against CPU and memory, because each operation uses the Argon2 resources you set.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.MinimumLength",
					"type": "integer",
					"label": "Minimum length",
					"help": "The shortest password Proctor accepts. Must be between 8 and 128. Proctor publishes it in public discovery, so hosted password forms can show the requirement.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.MaximumLength",
					"type": "integer",
					"label": "Maximum length",
					"help": "The longest password Proctor accepts, which also limits how much input it hashes. Must be at least MinimumLength and no more than 1024.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.ArgonMemoryKiB",
					"type": "integer",
					"label": "Argon memory ki b",
					"help": "The Argon2 memory cost for each operation, in KiB. Must be between 19456 and 1048576. When you plan capacity, multiply it by the number of concurrent operations and the number of application nodes.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.ArgonIterations",
					"type": "integer",
					"label": "Argon iterations",
					"help": "The Argon2 time cost. Must be between 1 and 20.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.ArgonParallelism",
					"type": "integer",
					"label": "Argon parallelism",
					"help": "The number of Argon2 lanes in each operation. Must be between 1 and 64.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Password.ArgonSaltBytes",
					"type": "integer",
					"label": "Argon salt bytes",
					"help": "The length of the random salt for new password hashes. Must be between 16 and 64 bytes.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimum": 16,
					"maximum": 64
				},
				{
					"path": "Authentication.Password.ArgonKeyBytes",
					"type": "integer",
					"label": "Argon key bytes",
					"help": "The length of the derived key for new password hashes. Must be between 16 and 64 bytes.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimum": 16,
					"maximum": 64
				},
				{
					"path": "Authentication.Password.HistoryCount",
					"type": "integer",
					"label": "History count",
					"help": "How many of a User's most recent passwords a new password must differ from, when they reset, change or set a password during enrollment. Must be between 0 and 24. 0 turns the check off, and Proctor discards the kept history at the next password change. Each kept password costs one Argon2 check during a change.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.AccessTTL",
					"type": "duration",
					"label": "Access TTL",
					"help": "How long a short-lived access credential lasts. Must be greater than zero and no greater than IdleTTL.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.RefreshTTL",
					"type": "duration",
					"label": "Refresh TTL",
					"help": "How long a refresh credential lasts. Must be greater than zero and no greater than AbsoluteTTL.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.IdleTTL",
					"type": "duration",
					"label": "Idle TTL",
					"help": "The longest a session can go without activity. Must be greater than zero and no greater than AbsoluteTTL.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.AbsoluteTTL",
					"type": "duration",
					"label": "Absolute TTL",
					"help": "The hard limit on a session's life, however active it is. Must be greater than zero.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.ActivityUpdateInterval",
					"type": "duration",
					"label": "Activity update interval",
					"help": "The shortest gap between two saved activity updates. Must be greater than zero and less than IdleTTL.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.MaximumPerUser",
					"type": "integer",
					"label": "Maximum per user",
					"help": "The most Web Sessions Proctor keeps for one User at once. Must be between 1 and 1000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.Sessions.RetiredRetention",
					"type": "duration",
					"label": "Retired retention",
					"help": "How long Proctor keeps a revoked or expired Session, or a replaced credential, before hourly maintenance deletes it. Proctor keeps a Session that audit or examination records still refer to until those records are removed. Must be between 1h and 8760h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "1h",
					"maximumDuration": "8760h"
				},
				{
					"path": "Authentication.RecentAuthenticationTTL",
					"type": "duration",
					"label": "Recent authentication TTL",
					"help": "How long a recent sign-in counts when a sensitive action asks the User to sign in again. Must be between 1m and 24h, and no greater than Sessions.AbsoluteTTL.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "1m",
					"maximumDuration": "24h"
				},
				{
					"path": "Authentication.LoginRateLimit.Window",
					"type": "duration",
					"label": "Window",
					"help": "The fixed window for sign-in attempts. Must be between 1s and 24h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "1s",
					"maximumDuration": "24h"
				},
				{
					"path": "Authentication.LoginRateLimit.MaximumAttempts",
					"type": "integer",
					"label": "Maximum attempts",
					"help": "The most attempts for one account from one source in the window. Must be between 1 and 10000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.LoginRateLimit.MaximumSourceAttempts",
					"type": "integer",
					"label": "Maximum source attempts",
					"help": "The most attempts from one source in the window. Must be between MaximumAttempts and 1000000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.LoginRateLimit.AccountFailuresBeforeDelay",
					"type": "integer",
					"label": "Account failures before delay",
					"help": "How many failed password checks against one account, from all sources together in the window, Proctor allows before it delays that account's sign-ins. Must be between 1 and 10000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.LoginRateLimit.MaximumAccountFailureDelay",
					"type": "duration",
					"label": "Maximum account failure delay",
					"help": "The longest delay Proctor adds to one sign-in for an account with failed password checks. Must be between 250ms and 30s.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "250ms",
					"maximumDuration": "30s"
				},
				{
					"path": "Authentication.AccountRecovery.EmailVerificationTTL",
					"type": "duration",
					"label": "Email verification TTL",
					"help": "How long an email verification credential lasts. Must be between 5m and 720h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "5m",
					"maximumDuration": "720h"
				},
				{
					"path": "Authentication.AccountRecovery.PasswordResetTTL",
					"type": "duration",
					"label": "Password reset TTL",
					"help": "How long a password reset credential lasts. Must be between 5m and 24h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "5m",
					"maximumDuration": "24h"
				},
				{
					"path": "Authentication.AccountRecovery.EmailChangeUndoTTL",
					"type": "duration",
					"label": "Email change undo TTL",
					"help": "How long the old address can undo an email change, using the single-use link Proctor sends it. It is also how long Proctor keeps trying to deliver that notice. Must be between 1h and 168h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "1h",
					"maximumDuration": "168h"
				},
				{
					"path": "Authentication.AccountRecovery.RateLimit.Window",
					"type": "duration",
					"label": "Window",
					"help": "The fixed window for recovery attempts. It also limits email change notices for each account, and undo attempts. Must be between 1s and 24h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "1s",
					"maximumDuration": "24h"
				},
				{
					"path": "Authentication.AccountRecovery.RateLimit.MaximumAttempts",
					"type": "integer",
					"label": "Maximum attempts",
					"help": "The most recovery attempts for one account in the window. Must be between 1 and 10000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.AccountRecovery.RateLimit.MaximumSourceAttempts",
					"type": "integer",
					"label": "Maximum source attempts",
					"help": "The most recovery attempts from one source in the window. Must be between the per-account value and 1000000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.PersonalAccessTokens.MinimumLifetime",
					"type": "duration",
					"label": "Minimum lifetime",
					"help": "The shortest lifetime a User can ask for. Must be between 5m and 24h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"minimumDuration": "5m",
					"maximumDuration": "24h"
				},
				{
					"path": "Authentication.PersonalAccessTokens.MaximumLifetime",
					"type": "duration",
					"label": "Maximum lifetime",
					"help": "The longest lifetime a User can ask for. Must be at least MinimumLifetime and no more than 8760h (365 days).",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.PersonalAccessTokens.LastUsedUpdateInterval",
					"type": "duration",
					"label": "Last used update interval",
					"help": "The shortest gap between two saved last-used updates. Must be greater than zero and less than MinimumLifetime.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.PersonalAccessTokens.MaximumPerUser",
					"type": "integer",
					"label": "Maximum per user",
					"help": "The most personal access tokens Proctor keeps for one User. Must be between 1 and 1000.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Authentication.MFA.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Turns on MFA enrollment and verification. When true, you need a valid primary encryption key.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.MFA.Issuer",
					"type": "string",
					"label": "Issuer",
					"help": "The issuer name that authenticator apps show. Must be 1 to 128 safe characters. Choose a name users can tell apart from other installations.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.MFA.EncryptionKey",
					"type": "string",
					"label": "Encryption key",
					"help": "The primary AES-256 key for encrypting new MFA secrets. It must be standard base64 that decodes to exactly 32 bytes. Required when MFA is on or when you have older keys listed. Secret.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.MFA.DecryptionKeys",
					"type": "string_list",
					"label": "Decryption keys",
					"help": "Up to eight unique older AES-256 keys, for secrets encrypted before a rotation. Each is a 32-byte key in standard base64, and must differ from the primary.",
					"secret": true,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.MFA.SetupTTL",
					"type": "duration",
					"label": "Setup TTL",
					"help": "How long an unfinished MFA setup stays open. Must be between 1m and 1h.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"minimumDuration": "1m",
					"maximumDuration": "1h"
				},
				{
					"path": "Authentication.MFA.RecoveryCodeCount",
					"type": "integer",
					"label": "Recovery code count",
					"help": "How many recovery codes a User gets at enrollment. Must be between 5 and 20.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.LoginStateTTL",
					"type": "duration",
					"label": "Login state TTL",
					"help": "How long the one-time state lasts that ties the start of an external sign-in to its callback. Must be between 1m and 30m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"minimumDuration": "1m",
					"maximumDuration": "30m"
				},
				{
					"path": "Authentication.External.Providers",
					"type": "object_list",
					"label": "Providers",
					"help": "The identity providers available for external sign-in.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].ID",
					"type": "string",
					"label": "ID",
					"help": "A stable name for the provider. Must be unique, be 1 to 64 lower-case letters, numbers, dots, underscores or hyphens, and start with a letter or number. Once identities are linked to it, treat it as permanent.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"maximumLength": 64
				},
				{
					"path": "Authentication.External.Providers[].Type",
					"type": "enum",
					"label": "Type",
					"help": "The core sign-in protocol for this provider, CAS or OpenID Connect.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"allowedValues": [
						"cas",
						"oidc"
					]
				},
				{
					"path": "Authentication.External.Providers[].DisplayName",
					"type": "string",
					"label": "Display name",
					"help": "The sign-in label users see. Must be 1 to 128 safe characters. Use the name your institution's users know their identity provider by.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"maximumLength": 128
				},
				{
					"path": "Authentication.External.Providers[].Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "When true, users can start new sign-ins with this provider. Keeping a provider turned off keeps its stable ID without showing it to users.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].AutoProvision",
					"type": "boolean",
					"label": "Auto provision",
					"help": "Creates a Proctor User after a valid sign-in when no linked identity exists yet. When it is on, you must map both username and email, and the profile values the provider returns must be valid for a User.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].BaseURL",
					"type": "string",
					"label": "CAS base URL",
					"help": "Base URL of the CAS service. Proctor appends the login and validation paths.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"cas"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].ValidationPath",
					"type": "string",
					"label": "CAS validation path",
					"help": "Absolute path below the CAS base URL for ticket validation.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"cas"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].Issuer",
					"type": "string",
					"label": "OIDC issuer",
					"help": "Issuer URL used for discovery and token verification. Changing the issuer requires entering the client secret again.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"oidc"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].ClientID",
					"type": "string",
					"label": "Client ID",
					"help": "Client identifier registered with the OpenID Connect issuer.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"oidc"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].Scopes",
					"type": "string_list",
					"label": "Scopes",
					"help": "Scopes requested during sign-in. Include openid.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"oidc"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].UseUserInfo",
					"type": "boolean",
					"label": "Use UserInfo",
					"help": "Fetch additional claims from the UserInfo endpoint after verifying the ID token.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"oidc"
						]
					}
				},
				{
					"path": "Authentication.External.Providers[].Timeout",
					"type": "duration",
					"label": "Provider request timeout",
					"help": "Maximum time for a provider request, between one and thirty seconds.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].MaxResponseBytes",
					"type": "integer",
					"label": "Maximum response bytes",
					"help": "Maximum size of a provider response, from 1024 through 2097152 bytes.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.Subject",
					"type": "string",
					"label": "Subject claim",
					"help": "Stable identifier linking a provider account to a Proctor user. OIDC uses sub.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.Username",
					"type": "string",
					"label": "Username claim",
					"help": "Attribute supplying the username when provisioning a new account.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.Email",
					"type": "string",
					"label": "Email claim",
					"help": "Attribute supplying the email address.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.EmailVerifiedClaim",
					"type": "string",
					"label": "Verified email claim",
					"help": "Attribute indicating the provider verified the email address.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.FirstName",
					"type": "string",
					"label": "First name claim",
					"help": "Attribute supplying the given name.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.LastName",
					"type": "string",
					"label": "Last name claim",
					"help": "Attribute supplying the family name.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.DisplayName",
					"type": "string",
					"label": "Display name claim",
					"help": "Attribute supplying the display name.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.HomeOrganization",
					"type": "string",
					"label": "Home organization claim",
					"help": "Attribute identifying the person’s home organization.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.Affiliation",
					"type": "string",
					"label": "Affiliation claim",
					"help": "Attribute listing institutional affiliations.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.AllowedHomeOrganizations",
					"type": "string_list",
					"label": "Allowed home organizations",
					"help": "Accept sign-ins from these home organizations. An empty list permits any organization.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.TrustEmail",
					"type": "boolean",
					"label": "Trust email",
					"help": "Trust the email attribute released by the identity provider.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.MultiFactorAttribute",
					"type": "string",
					"label": "Multi-factor claim",
					"help": "Attribute indicating how the provider authenticated the person.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].Claims.MultiFactorValues",
					"type": "string_list",
					"label": "Multi-factor values",
					"help": "Claim values that indicate multi-factor authentication.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true
				},
				{
					"path": "Authentication.External.Providers[].ClientSecret",
					"type": "string",
					"label": "Client secret",
					"help": "Credential for authenticating this client to its issuer.",
					"secret": true,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": true,
					"visibleWhen": {
						"path": "Authentication.External.Providers[].Type",
						"values": [
							"oidc"
						]
					}
				}
			]
		},
		{
			"category": "Localization",
			"label": "Localization",
			"help": "Set the default language used by the installation.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Localization.DefaultLocale",
					"type": "string",
					"label": "Default locale",
					"help": "The fallback locale for the whole installation. It must be a language tag with no leading or trailing spaces, no longer than 35 characters. Each part between hyphens must be 1 to 8 letters, and parts after the first can also contain digits. At startup, Proctor also needs a bundled catalog that matches.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Log",
			"label": "Logging",
			"help": "Configure the logging pipeline and its outputs.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Log.MaxFieldBytes",
					"type": "integer",
					"label": "Maximum field bytes",
					"help": "The largest encoded size Proctor keeps for one structured field. Must be between 256 and 1048576 bytes. This limit keeps logs safe. It doesn't make it acceptable to log secrets or user content of any size.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 256,
					"maximum": 1048576
				},
				{
					"path": "Log.QueueSize",
					"type": "integer",
					"label": "Queue size",
					"help": "How many records the shared background queue holds. Must be between 1 and 1048576.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 1,
					"maximum": 1048576
				},
				{
					"path": "Log.EnqueueTimeout",
					"type": "duration",
					"label": "Enqueue timeout",
					"help": "The longest Proctor waits to queue a record when the queue is busy. Must be greater than zero and no more than 1m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximumDuration": "1m"
				},
				{
					"path": "Log.FlushTimeout",
					"type": "duration",
					"label": "Flush timeout",
					"help": "The deadline when Proctor is asked to flush the pipeline. Must be greater than zero and no more than 1m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximumDuration": "1m"
				},
				{
					"path": "Log.ShutdownTimeout",
					"type": "duration",
					"label": "Shutdown timeout",
					"help": "The deadline for draining and closing logging at shutdown or when Proctor replaces the pipeline. Must be greater than zero and no more than 1m.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximumDuration": "1m"
				},
				{
					"path": "Log.Targets",
					"type": "object_list",
					"label": "Targets",
					"help": "The configured targets that receive log records.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Log.Targets[].Name",
					"type": "string",
					"label": "Name",
					"help": "A stable name for the target, unique in the list. Required. It identifies the output in diagnostics and when you compare configurations.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Log.Targets[].Type",
					"type": "enum",
					"label": "Type",
					"help": "Where the output goes: console or file.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"allowedValues": [
						"console",
						"file"
					]
				},
				{
					"path": "Log.Targets[].Level",
					"type": "enum",
					"label": "Level",
					"help": "The lowest severity written: trace, debug, info, warn or error. Don't leave the verbose levels on for long without checking what data they expose and how much they write.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"allowedValues": [
						"trace",
						"debug",
						"info",
						"warn",
						"error"
					]
				},
				{
					"path": "Log.Targets[].Format",
					"type": "enum",
					"label": "Format",
					"help": "How records are written: text for people to read, or json for log collectors.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"allowedValues": [
						"text",
						"json"
					]
				},
				{
					"path": "Log.Targets[].File",
					"type": "string",
					"label": "File",
					"help": "The file a file target writes to. Required for file output. It can't contain null or line break characters, and must be empty for console. A relative path starts from the process working directory.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"visibleWhen": {
						"path": "Log.Targets[].Type",
						"values": [
							"file"
						]
					}
				},
				{
					"path": "Log.Targets[].QueueSize",
					"type": "integer",
					"label": "Queue size",
					"help": "How many records this target's background queue holds. Must be between 1 and 1048576. This stops a slow target from using unlimited memory.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 1,
					"maximum": 1048576
				},
				{
					"path": "Log.Targets[].MaxSizeMB",
					"type": "integer",
					"label": "Maximum size MiB",
					"help": "The size, in MiB, at which a file target starts a new file. File targets need a value between 1 and 10240. Console output doesn't use it.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 1,
					"maximum": 10240,
					"visibleWhen": {
						"path": "Log.Targets[].Type",
						"values": [
							"file"
						]
					}
				},
				{
					"path": "Log.Targets[].MaxAgeDays",
					"type": "integer",
					"label": "Maximum age days",
					"help": "The oldest a rotated log file can get before Proctor removes it. For file targets, must be between 0 and 3650. 0 turns off removal by age.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximum": 3650,
					"visibleWhen": {
						"path": "Log.Targets[].Type",
						"values": [
							"file"
						]
					}
				},
				{
					"path": "Log.Targets[].MaxBackups",
					"type": "integer",
					"label": "Maximum backups",
					"help": "The most rotated files Proctor keeps. For file targets, must be between 0 and 10000. 0 turns off removal by count.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximum": 10000,
					"visibleWhen": {
						"path": "Log.Targets[].Type",
						"values": [
							"file"
						]
					}
				},
				{
					"path": "Log.Targets[].Compress",
					"type": "boolean",
					"label": "Compress",
					"help": "When true, Proctor compresses rotated log files. It has no effect on console output.",
					"secret": false,
					"apply": "live",
					"affectsExams": false,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"visibleWhen": {
						"path": "Log.Targets[].Type",
						"values": [
							"file"
						]
					}
				}
			]
		},
		{
			"category": "Execution",
			"label": "Execution",
			"help": "Configure exam execution hosts and environment capacity.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Execution.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Whether Exams may be published with execution. While it is off, no environment is created and publishing an Exam whose execution policy is enabled is refused with exam.execution.disabled. Turning it on needs at least one host.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts",
					"type": "object_list",
					"label": "Hosts",
					"help": "The execution hosts eligible to run exam environments.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts[].Name",
					"type": "string",
					"label": "Name",
					"help": "One execution host per entry, at most 64. The host's name in environment records and logs: a lowercase letter, then up to 62 lowercase letters, digits or hyphens, unique among the hosts.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts[].Address",
					"type": "string",
					"label": "Address",
					"help": "The host's host:port.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts[].ServerName",
					"type": "string",
					"label": "Server name",
					"help": "The name the host's TLS certificate must carry.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts[].CAPEM",
					"type": "string",
					"label": "CAPEM",
					"help": "The PEM certificate authority that issued that certificate.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Hosts[].Token",
					"type": "string",
					"label": "Token",
					"help": "The token Proctor authenticates with. It is never logged, and proctor config get always redacts it.",
					"secret": true,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Owners",
					"type": "integer",
					"label": "Owners",
					"help": "How many environments one node owns at once, from 1 to 100000. Another node takes the rest.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				}
			]
		},
		{
			"category": "Assistant",
			"label": "Assistant",
			"help": "Configure assistant providers and their connection settings.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Assistant.Enabled",
					"type": "boolean",
					"label": "Enabled",
					"help": "Whether Exams may be published with the assistant. While it is off, no assistant runs, and publishing an Exam whose assistant policy is enabled is refused with exam.assistant.disabled. Turning it on needs at least one provider.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers",
					"type": "object_list",
					"label": "Providers",
					"help": "The providers available to the assistant runtime.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Name",
					"type": "string",
					"label": "Name",
					"help": "One provider per entry, at most 64. The name assistant profiles refer to: a lowercase letter, then up to 62 lowercase letters, digits or hyphens, unique among the providers. Removing or renaming a provider makes every profile that names it unusable for publication.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"maximumLength": 63
				},
				{
					"path": "Assistant.Providers[].Kind",
					"type": "enum",
					"label": "Kind",
					"help": "Choose openai_responses for the OpenAI Responses API, openai_compatible for the Chat Completions API supported by vLLM, Ollama and LiteLLM, or anthropic for the Anthropic Messages API.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"allowedValues": [
						"openai_compatible",
						"openai_responses",
						"anthropic"
					]
				},
				{
					"path": "Assistant.Providers[].BaseURL",
					"type": "string",
					"label": "Base URL",
					"help": "The absolute https or http URL of the API, including its version path, such as https://models.internal.example.edu/v1. It may not carry credentials, a query or a fragment. Proctor adds responses, chat/completions, or messages to it, and never follows a redirect.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"format": "url"
				},
				{
					"path": "Assistant.Providers[].APIKey",
					"type": "string",
					"label": "API key",
					"help": "The credential Proctor sends: as a bearer token for openai_responses and openai_compatible, and as x-api-key for anthropic. A single line of at most 8192 bytes. Leave it empty for a self-hosted server that doesn't ask for one. It is never logged, and proctor config get always redacts it.",
					"secret": true,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false,
					"maximumLength": 8192
				},
				{
					"path": "Assistant.Providers[].Capabilities.ToolChoice",
					"type": "boolean",
					"label": "Tool choice",
					"help": "The server accepts tool_choice. Leave it off if the deployed server version ignores or rejects it.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Capabilities.ParallelTools",
					"type": "boolean",
					"label": "Parallel tools",
					"help": "The server accepts the parallel tool call setting. Proctor uses it to ask for one tool call at a time.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Capabilities.Streaming",
					"type": "boolean",
					"label": "Streaming",
					"help": "Ask the provider to stream replies. Turn it on for every server that supports streaming, so candidates see the reply as it is written.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Capabilities.CompletionTokens",
					"type": "boolean",
					"label": "Completion tokens",
					"help": "For openai_compatible: send the output limit as max_completion_tokens rather than max_tokens. Some hosted vendors require it for newer models.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Capabilities.StreamUsage",
					"type": "boolean",
					"label": "Stream usage",
					"help": "For openai_compatible with Streaming on: ask for token usage at the end of the stream. Without it, or when a server drops that last chunk, Proctor estimates usage and charges the budget conservatively. openai_responses and anthropic ignore the flag and read usage from the response.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false
				},
				{
					"path": "Assistant.Providers[].Timeout",
					"type": "duration",
					"label": "Timeout",
					"help": "How long one request to the provider may take, from 1s to 10m. There is no default.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimumDuration": "1s",
					"maximumDuration": "10m"
				},
				{
					"path": "Assistant.Providers[].MaxResponseBytes",
					"type": "integer",
					"label": "Maximum response bytes",
					"help": "The most bytes Proctor reads from one response, from 1024 to 67108864 (64 MiB). A longer response ends the turn with an error. There is no default.",
					"secret": false,
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": false,
					"notifyAdministrators": false,
					"minimum": 1024,
					"maximum": 67108864
				}
			]
		},
		{
			"category": "Plugins",
			"label": "Plugins",
			"help": "Configure the installation-wide settings for compiled plugins.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Plugins",
					"type": "map",
					"label": "Plugins",
					"help": "Secrets for each plugin, keyed by its ID: 1–64 lowercase letters, digits, dots or hyphens, starting with a letter. Each value is an object with one member, Secrets: the plugin's own JSON object of at most 64 KiB, or null. The plugin validates its secrets when it starts, and proctor config get always redacts them. A key that names no compiled-in plugin stops the server from starting.",
					"secret": false,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Plugins.*.Secrets",
					"type": "map",
					"label": "Secrets",
					"help": "The plugin-specific credentials. These are stored sealed and masked in settings responses.",
					"secret": true,
					"apply": "restart",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				}
			]
		}
	]
} as const;

export const BOARD_SETTINGS_VALUES: Readonly<Record<string, unknown>> = {
	"Server": {
		"ListenAddress": "0.0.0.0:8065",
		"PublicURL": "https://proctor.northbridge.example",
		"DocumentationURL": "https://docs.northbridge.example/proctor",
		"WebappDirectory": "./webapp/dist",
		"TLS": {
			"Mode": "disabled",
			"CertificatePEM": "",
			"PrivateKeyPEM": "",
			"LetsEncrypt": {
				"Email": "",
				"AcceptTermsOfService": false
			},
			"ForwardHTTPToHTTPS": false,
			"HTTPListenAddress": "127.0.0.1:8080",
			"StrictTransportSecurityMaxAge": "8760h0m0s"
		},
		"ReadHeaderTimeout": "10s",
		"ReadTimeout": "30s",
		"WriteTimeout": "30s",
		"IdleTimeout": "2m0s",
		"ShutdownTimeout": "15s",
		"MaxHeaderBytes": 1048576,
		"MaxBodyBytes": 1048576,
		"TrustedProxies": [
			"10.0.0.0/8",
			"10.1.0.0/16"
		]
	},
	"Metrics": {
		"Enabled": true,
		"ListenAddress": "0.0.0.0:8067",
		"BearerToken": "********",
		"TLS": {
			"CertificateFile": "",
			"PrivateKeyFile": ""
		},
		"ReadHeaderTimeout": "5s",
		"ReadTimeout": "10s",
		"WriteTimeout": "30s",
		"IdleTimeout": "1m0s",
		"ShutdownTimeout": "5s",
		"MaximumConcurrentScrapes": 2,
		"ProfilingEnabled": false
	},
	"Tracing": {
		"Enabled": true,
		"EndpointURL": "https://otel.northbridge.example/v1/traces",
		"SampleRatio": 0.2,
		"Headers": {
			"x-honeycomb-team": "********"
		},
		"ExportTimeout": "10s",
		"ShutdownTimeout": "5s"
	},
	"Database": {
		"MaxOpenConnections": 60,
		"MaxIdleConnections": 40,
		"ConnectionMaxLifetime": "30m0s",
		"ConnectionMaxIdleTime": "10m0s",
		"ControlConnections": 2,
		"QueryTimeout": "10s",
		"MigrationTimeout": "1m0s",
		"SlowOperationThreshold": "0s"
	},
	"Cache": {
		"Backend": "redis",
		"Namespace": "northbridge",
		"Memory": {
			"MaxEntries": 100000,
			"MaxBytes": 67108864,
			"MaxCounters": 100000
		},
		"Redis": {
			"Addresses": [
				"redis-1.northbridge.internal:6379",
				"redis-2.northbridge.internal:6379"
			],
			"Username": "proctor",
			"Password": "********",
			"Database": 0,
			"TLS": true,
			"ConnectTimeout": "5s"
		}
	},
	"Cluster": {
		"Backend": "memberlist",
		"Memberlist": {
			"BindAddress": "10.0.1.11:7946",
			"EncryptionKey": "********",
			"DecryptionKeys": [
				"********"
			],
			"SeedAddresses": [
				"10.0.1.11:7946",
				"10.0.1.12:7946"
			],
			"DiscoveryTTL": "30s",
			"DiscoveryHeartbeat": "10s",
			"AllowPublicBind": false
		}
	},
	"Mail": {
		"Enabled": true,
		"Backend": "smtp",
		"FromAddress": "exams@northbridge.example",
		"FromName": "Northbridge Exams",
		"SupportAddress": "it-help@northbridge.example",
		"DisplayTimezone": "Europe/London",
		"SMTP": {
			"Address": "smtp.northbridge.example:587",
			"ServerName": "",
			"LocalName": "",
			"Security": "starttls",
			"Username": "proctor-mail",
			"Password": "********",
			"Authentication": "plain",
			"Timeout": "30s",
			"MessageIDDomain": "mail.northbridge.example",
			"MaxMessageBytes": 26214400,
			"MaxRecipients": 100
		},
		"SecretSealing": {
			"EncryptionKey": "********",
			"DecryptionKeys": [
				"********"
			]
		}
	},
	"VFS": {
		"Backend": "s3",
		"Local": {
			"Root": "./data"
		},
		"S3": {
			"Endpoint": "s3.eu-west-2.amazonaws.com",
			"AccessKey": "********",
			"SecretKey": "********",
			"SessionToken": "",
			"Bucket": "northbridge-proctor",
			"Prefix": "",
			"Region": "eu-west-2",
			"Secure": true
		}
	},
	"FileContent": {
		"MaximumConcurrentOperations": 4
	},
	"Authentication": {
		"Bootstrap": {
			"Secret": "",
			"DevelopmentMode": false
		},
		"Password": {
			"MaximumConcurrentOperations": 2,
			"MinimumLength": 12,
			"MaximumLength": 128,
			"ArgonMemoryKiB": 65536,
			"ArgonIterations": 3,
			"ArgonParallelism": 2,
			"ArgonSaltBytes": 16,
			"ArgonKeyBytes": 32,
			"HistoryCount": 5
		},
		"Sessions": {
			"AccessTTL": "15m0s",
			"RefreshTTL": "720h0m0s",
			"IdleTTL": "168h0m0s",
			"AbsoluteTTL": "720h0m0s",
			"ActivityUpdateInterval": "5m0s",
			"MaximumPerUser": 10,
			"RetiredRetention": "720h0m0s"
		},
		"RecentAuthenticationTTL": "15m0s",
		"LoginRateLimit": {
			"Window": "1m0s",
			"MaximumAttempts": 10,
			"MaximumSourceAttempts": 1000,
			"AccountFailuresBeforeDelay": 5,
			"MaximumAccountFailureDelay": "4s"
		},
		"AccountRecovery": {
			"EmailVerificationTTL": "24h0m0s",
			"PasswordResetTTL": "1h0m0s",
			"EmailChangeUndoTTL": "72h0m0s",
			"RateLimit": {
				"Window": "15m0s",
				"MaximumAttempts": 3,
				"MaximumSourceAttempts": 100
			}
		},
		"PersonalAccessTokens": {
			"MinimumLifetime": "1h0m0s",
			"MaximumLifetime": "2160h0m0s",
			"LastUsedUpdateInterval": "5m0s",
			"MaximumPerUser": 50
		},
		"MFA": {
			"Enabled": true,
			"Issuer": "Northbridge Proctor",
			"EncryptionKey": "********",
			"DecryptionKeys": [],
			"SetupTTL": "10m0s",
			"RecoveryCodeCount": 10
		},
		"External": {
			"LoginStateTTL": "10m0s",
			"Providers": [
				{
					"ID": "microsoft",
					"Type": "oidc",
					"DisplayName": "Microsoft",
					"Enabled": true,
					"AutoProvision": false,
					"BaseURL": "",
					"ValidationPath": "",
					"Issuer": "https://login.microsoftonline.com/3f2a91c4-7d1e-4b8a-9f0e-2c6d5b8a1e47/v2.0",
					"ClientID": "6f1c9a2e-41b8-4d7e-9c0a-2b5e7f31d8a4",
					"Scopes": [
						"openid",
						"profile",
						"email"
					],
					"UseUserInfo": false,
					"Timeout": "10s",
					"MaxResponseBytes": 1048576,
					"Claims": {
						"Subject": "sub",
						"Username": "preferred_username",
						"Email": "email",
						"EmailVerifiedClaim": "",
						"FirstName": "given_name",
						"LastName": "family_name",
						"DisplayName": "name",
						"HomeOrganization": "",
						"Affiliation": "",
						"AllowedHomeOrganizations": [],
						"TrustEmail": true,
						"MultiFactorAttribute": "amr",
						"MultiFactorValues": [
							"mfa"
						]
					},
					"ClientSecret": "********"
				},
				{
					"ID": "campus-cas",
					"Type": "cas",
					"DisplayName": "Campus sign-in",
					"Enabled": false,
					"AutoProvision": true,
					"BaseURL": "https://sso.northbridge.example/cas",
					"ValidationPath": "/p3/serviceValidate",
					"Issuer": "",
					"ClientID": "",
					"Scopes": [],
					"UseUserInfo": false,
					"Timeout": "10s",
					"MaxResponseBytes": 1048576,
					"Claims": {
						"Subject": "uid",
						"Username": "uid",
						"Email": "mail",
						"EmailVerifiedClaim": "",
						"FirstName": "givenName",
						"LastName": "sn",
						"DisplayName": "displayName",
						"HomeOrganization": "schacHomeOrganization",
						"Affiliation": "eduPersonAffiliation",
						"AllowedHomeOrganizations": [
							"northbridge.example"
						],
						"TrustEmail": true,
						"MultiFactorAttribute": "",
						"MultiFactorValues": []
					},
					"ClientSecret": ""
				}
			]
		}
	},
	"Localization": {
		"DefaultLocale": "en"
	},
	"Log": {
		"MaxFieldBytes": 16384,
		"QueueSize": 1024,
		"EnqueueTimeout": "250ms",
		"FlushTimeout": "5s",
		"ShutdownTimeout": "10s",
		"Targets": [
			{
				"Name": "console",
				"Type": "console",
				"Level": "info",
				"Format": "json",
				"File": "",
				"QueueSize": 256,
				"MaxSizeMB": 0,
				"MaxAgeDays": 0,
				"MaxBackups": 0,
				"Compress": false
			}
		]
	},
	"Execution": {
		"Enabled": true,
		"Hosts": [
			{
				"Name": "exec-1",
				"Address": "exec-1.northbridge.internal:7443",
				"ServerName": "exec-1.northbridge.internal",
				"CAPEM": "",
				"Token": "********"
			},
			{
				"Name": "exec-2",
				"Address": "exec-2.northbridge.internal:7443",
				"ServerName": "exec-2.northbridge.internal",
				"CAPEM": "",
				"Token": "********"
			}
		],
		"Owners": 512
	},
	"Assistant": {
		"Enabled": true,
		"Providers": [
			{
				"Name": "anthropic",
				"Kind": "anthropic",
				"BaseURL": "https://api.anthropic.com/v1",
				"APIKey": "********",
				"Capabilities": {
					"ToolChoice": true,
					"ParallelTools": true,
					"Streaming": true,
					"CompletionTokens": false,
					"StreamUsage": false
				},
				"Timeout": "2m0s",
				"MaxResponseBytes": 8388608
			},
			{
				"Name": "campus-vllm",
				"Kind": "openai_compatible",
				"BaseURL": "https://models.northbridge.example/v1",
				"APIKey": "",
				"Capabilities": {
					"ToolChoice": true,
					"ParallelTools": false,
					"Streaming": true,
					"CompletionTokens": false,
					"StreamUsage": true
				},
				"Timeout": "3m0s",
				"MaxResponseBytes": 8388608
			}
		]
	},
	"Plugins": {}
};

export const BOARD_SETTINGS_REVISIONS: Readonly<Record<string, number>> = {
	"Server": 6,
	"Metrics": 3,
	"Tracing": 2,
	"Database": 2,
	"Cache": 4,
	"Cluster": 3,
	"Mail": 14,
	"VFS": 3,
	"FileContent": 1,
	"Authentication": 22,
	"Localization": 1,
	"Log": 3,
	"Execution": 7,
	"Assistant": 5,
	"Plugins": 1
};
