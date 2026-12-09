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
			"help": "The address people use, how the server listens, and its built-in TLS.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Server.ListenAddress",
					"type": "string",
					"label": "Listen address",
					"help": "Host and port the server listens on.",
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
					"help": "The address people and Proctor Desktop use. Every link Proctor sends starts with it.",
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
					"help": "Where your copy of the Proctor documentation lives. Error messages link to it.",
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
					"label": "Web app folder",
					"help": "The folder holding the built web app.",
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
					"help": "Choose disabled when a proxy in front of Proctor handles TLS.",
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
					"label": "Certificate",
					"help": "The certificate chain, in PEM.",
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
					"label": "Private key",
					"help": "The certificate’s private key, in PEM.",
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
					"label": "Contact email",
					"help": "Let’s Encrypt writes here about expiring certificates.",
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
					"label": "Accept the Let’s Encrypt terms",
					"help": "Required to get certificates from Let’s Encrypt.",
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
					"label": "Redirect HTTP to HTTPS",
					"help": "Also listens on plain HTTP and redirects to HTTPS. Let’s Encrypt needs it.",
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
					"help": "Host and port for the plain HTTP listener.",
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
					"label": "HSTS duration",
					"help": "How long browsers must use HTTPS only. 0 turns HSTS off.",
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
					"label": "Header read timeout",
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
					"label": "Request read timeout",
					"help": "Uploads get extra time for their size.",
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
					"label": "Response write timeout",
					"help": "Uploads and downloads get extra time for their size.",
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
					"label": "Idle connection timeout",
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
					"help": "The most time a server takes to stop, for every step together.",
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
					"label": "Largest request headers",
					"help": "In bytes.",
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
					"label": "Largest request",
					"help": "In bytes. Some requests have a lower limit.",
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
					"help": "IP addresses or ranges of the proxies in front of Proctor. They must replace any X-Request-ID the client sends.",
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
			"help": "A Prometheus endpoint for monitoring this installation.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Metrics.Enabled",
					"type": "boolean",
					"label": "Metrics endpoint",
					"help": "Serves Prometheus metrics on a separate address.",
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
					"help": "Host and port for metrics. Must differ from the server’s own addresses.",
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
					"help": "Scrapers send it to read metrics. Required unless metrics listen on loopback.",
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
					"help": "Path to the certificate chain, in PEM. Set it with the private key.",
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
					"help": "Path to the private key, in PEM.",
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
					"label": "Header read timeout",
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
					"label": "Request read timeout",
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
					"label": "Response write timeout",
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
					"label": "Idle connection timeout",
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
					"label": "Scrapes at once",
					"help": "Per server.",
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
					"label": "Profiling",
					"help": "Also serves Go profiles under /debug/pprof/. Needs a bearer token.",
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
			"help": "Sends OpenTelemetry traces to a collector.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Tracing.Enabled",
					"type": "boolean",
					"label": "Tracing",
					"help": "Records requests, database work and jobs as traces.",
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
					"label": "Collector URL",
					"help": "The full OTLP/HTTP traces URL.",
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
					"help": "The share of requests traced, from 0 to 1.",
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
					"help": "Sent with every export, usually your tracing service’s API key. Needs an https collector unless it’s on loopback.",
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
					"help": "Time to send the last traces when a server stops.",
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
			"label": "Database",
			"help": "Connections to PostgreSQL.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Database.MaxOpenConnections",
					"type": "integer",
					"label": "Open connections",
					"help": "The most connections each server opens. At least 2.",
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
					"label": "Idle connections",
					"help": "The most kept open while unused. At least half the open connections.",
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
					"label": "Connection lifetime",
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
					"label": "Connection idle time",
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
					"label": "Reserved connections",
					"help": "Kept apart so a busy server still holds its place in the cluster.",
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
					"help": "How long a server waits for database upgrades when it starts.",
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
					"label": "Slow query warning",
					"help": "Logs a warning for anything slower. 0 turns it off.",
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
			"help": "Where temporary data is kept: in each server, or shared in Redis.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Cache.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "Use redis when you run more than one server.",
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
					"help": "Keeps this installation’s keys apart when several share one Redis.",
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
					"label": "Entries",
					"help": "The most items kept.",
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
					"label": "Size",
					"help": "In bytes.",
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
					"label": "Sign-in counters",
					"help": "Tracks sign-in attempts. When all are in use, new sign-ins wait until one frees up.",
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
					"help": "Host and port of each Redis server.",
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
					"label": "Database number",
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
					"help": "Connects to Redis over TLS.",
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
			"help": "How servers find and talk to each other.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Cluster.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "Use memberlist when you run more than one server.",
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
					"label": "Listen address",
					"help": "Host and port for traffic between servers.",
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
					"help": "Encrypts traffic between servers.",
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
					"label": "Older keys",
					"help": "Still accepted while you rotate the key. Up to 8.",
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
					"help": "Servers a new server contacts to join. Up to 32.",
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
					"label": "Discovery record lifetime",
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
					"label": "Discovery refresh",
					"help": "Less than half the record lifetime.",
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
					"label": "Allow a public address",
					"help": "Confirms you mean to listen on a public address. Restrict access with your firewall.",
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
			"help": "How Proctor sends email, and who it comes from.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Mail.Enabled",
					"type": "boolean",
					"label": "Send mail",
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
					"help": "Your SMTP service must be allowed to send from its domain.",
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
					"help": "Messages and sign-in pages tell people to write here. Leave it empty to name the institution instead.",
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
					"label": "Time zone",
					"help": "For dates in messages, unless a person chose their own. Exam messages always use it. Empty means UTC.",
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
					"label": "Server",
					"help": "Host and port.",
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
					"label": "Certificate name",
					"help": "The name to check the server’s certificate against, when it differs from the host.",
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
					"label": "HELO name",
					"help": "The name Proctor gives the server.",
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
					"help": "Use none only for local testing.",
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
					"help": "Anything but none needs a username and starttls or tls.",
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
					"label": "Message-ID domain",
					"help": "A domain you control.",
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
					"label": "Largest message",
					"help": "In bytes. Your SMTP service may have a lower limit.",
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
					"label": "Recipients per message",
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
					"help": "Encrypts the SMTP password and other mail secrets.",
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
					"label": "Older keys",
					"help": "Still read while you rotate the key. Up to 8.",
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
			"help": "Where exam files and submissions are stored.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "VFS.Backend",
					"type": "enum",
					"label": "Backend",
					"help": "Use s3 when you run more than one server.",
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
					"label": "Folder",
					"help": "Back it up together with the database.",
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
					"help": "The S3-compatible service’s address.",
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
					"help": "Only for temporary credentials.",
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
					"help": "Use one when the bucket is shared.",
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
					"label": "Use TLS",
					"help": "Turn off only on an isolated test setup.",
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
			"label": "File processing",
			"help": "How much file checking and conversion each server does at once.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "FileContent.MaximumConcurrentOperations",
					"type": "integer",
					"label": "Operations at once",
					"help": "Per server. Raise it only after measuring CPU and memory.",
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
			"help": "Passwords, sessions, two-step verification and sign-in providers.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Authentication.Bootstrap.Secret",
					"type": "string",
					"label": "Setup secret",
					"help": "Protects the first-run setup page.",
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
					"help": "Allowed only when the server and its public URL are on loopback.",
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
					"label": "Checks at once",
					"help": "Password checks each server runs at once. Each uses the memory set below.",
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
					"label": "Shortest password",
					"help": "Sign-in pages show it.",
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
					"label": "Longest password",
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
					"label": "Argon2 memory",
					"help": "In KiB, per check.",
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
					"label": "Argon2 iterations",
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
					"label": "Argon2 parallelism",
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
					"label": "Salt length",
					"help": "In bytes.",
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
					"label": "Key length",
					"help": "In bytes.",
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
					"label": "Password history",
					"help": "A new password must differ from this many recent ones. 0 turns it off.",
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
					"label": "Access token lifetime",
					"help": "No longer than the idle timeout.",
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
					"label": "Refresh token lifetime",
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
					"label": "Idle timeout",
					"help": "Signs people out after this long without activity.",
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
					"label": "Session lifetime",
					"help": "Signs people out after this long, however active they are.",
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
					"help": "How often activity is saved. Less than the idle timeout.",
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
					"label": "Sessions per person",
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
					"label": "Keep ended sessions",
					"help": "Then they’re deleted, unless a record still refers to them.",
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
					"label": "Recent sign-in",
					"help": "How long a sign-in counts as recent for sensitive actions.",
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
					"label": "Attempts per account",
					"help": "From one address in the window.",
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
					"label": "Attempts per address",
					"help": "For all accounts in the window.",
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
					"label": "Failures before slowing down",
					"help": "Wrong passwords for one account in the window, from anywhere.",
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
					"label": "Longest delay",
					"help": "Added to each sign-in after that.",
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
					"label": "Verification link lifetime",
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
					"label": "Reset link lifetime",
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
					"label": "Undo email change",
					"help": "How long the old address can undo a change.",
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
					"label": "Attempts per account",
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
					"label": "Attempts per address",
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
					"label": "Shortest lifetime",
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
					"label": "Longest lifetime",
					"help": "Up to a year.",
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
					"label": "Last-used update interval",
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
					"label": "Tokens per person",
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
					"label": "Two-step verification",
					"help": "Lets people turn on two-step verification.",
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
					"label": "Name in authenticator apps",
					"help": "Choose one people can tell apart from other services.",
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
					"help": "Encrypts two-step verification secrets.",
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
					"label": "Older keys",
					"help": "Still read while you rotate the key. Up to 8.",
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
					"label": "Setup time limit",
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
					"label": "Recovery codes",
					"help": "How many each person gets.",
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
					"label": "Sign-in time limit",
					"help": "How long a person has to finish signing in with a provider.",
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
					"label": "Sign-in providers",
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
					"help": "Lowercase letters, numbers, dots, underscores and hyphens. Can’t change once people sign in with it.",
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
					"label": "Name",
					"help": "Shown on the sign-in button.",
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
					"label": "Show on sign-in",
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
					"label": "Create accounts",
					"help": "Creates a Proctor account the first time someone signs in. Needs the username and email attributes.",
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
					"label": "CAS URL",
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
					"label": "Validation path",
					"help": "Below the CAS URL.",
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
					"label": "Issuer URL",
					"help": "Changing it needs the client secret again.",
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
					"help": "Include openid.",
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
					"label": "Read UserInfo",
					"help": "Also reads details from the provider’s UserInfo endpoint.",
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
					"label": "Timeout",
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
					"label": "Largest response",
					"help": "In bytes.",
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
					"label": "Subject",
					"help": "Must never change for a person.",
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
					"label": "Username",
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
					"label": "Email",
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
					"label": "Email verified",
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
					"label": "First name",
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
					"label": "Last name",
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
					"label": "Display name",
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
					"label": "Home organisation",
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
					"label": "Affiliation",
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
					"label": "Allowed organisations",
					"help": "Only these can sign in. Empty allows any.",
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
					"label": "Trust the email",
					"help": "Treats the provider’s email as verified.",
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
					"label": "Two-step attribute",
					"help": "Says how the provider verified the person.",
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
					"label": "Two-step values",
					"help": "Values that mean two-step verification was used.",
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
			"label": "Language",
			"help": "The language Proctor uses when a person hasn’t chosen one.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Localization.DefaultLocale",
					"type": "string",
					"label": "Default language",
					"help": "A language tag, such as en or fr-CA.",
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
			"help": "Where server logs are written.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Log.MaxFieldBytes",
					"type": "integer",
					"label": "Largest field",
					"help": "In bytes. Longer values are cut.",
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
					"help": "Records waiting to be written.",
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
					"label": "Queue timeout",
					"help": "How long to wait when the queue is full.",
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
					"label": "Outputs",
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
					"help": "Turn on debug or trace only briefly: they write much more.",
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
					"help": "Text to read, JSON for a log collector.",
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
					"help": "Only for file outputs.",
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
					"label": "Rotate at",
					"help": "In MiB.",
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
					"label": "Keep for",
					"help": "In days. 0 keeps them.",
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
					"label": "Old files to keep",
					"help": "0 keeps them all.",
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
					"label": "Compress old files",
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
			"label": "Code execution",
			"help": "The hosts that run candidates’ code during exams.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Execution.Enabled",
					"type": "boolean",
					"label": "Code execution",
					"help": "Lets exams run candidates’ code. Needs at least one host.",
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
					"help": "Lowercase letters, numbers and hyphens.",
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
					"help": "Host and port.",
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
					"label": "Certificate name",
					"help": "The name on the host’s certificate.",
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
					"label": "Certificate authority",
					"help": "The authority that issued the host’s certificate, in PEM.",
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
					"secret": true,
					"destinationFields": [
						"Execution.Hosts[].Name",
						"Execution.Hosts[].Address",
						"Execution.Hosts[].ServerName",
						"Execution.Hosts[].CAPEM"
					],
					"apply": "live",
					"affectsExams": true,
					"lockoutRisk": false,
					"reauthenticate": true,
					"notifyAdministrators": false
				},
				{
					"path": "Execution.Owners",
					"type": "integer",
					"label": "Environments per server",
					"help": "How many code environments each server manages.",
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
			"help": "The AI providers the exam assistant can use.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Assistant.Enabled",
					"type": "boolean",
					"label": "Assistant",
					"help": "Lets exams offer the assistant. Needs at least one provider.",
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
					"help": "Lowercase letters, numbers and hyphens. Exams refer to it, so renaming it stops them publishing.",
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
					"label": "API",
					"help": "openai_compatible covers vLLM, Ollama and LiteLLM.",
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
					"help": "Including the version, such as https://models.example.edu/v1.",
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
					"help": "Leave it empty if your server doesn’t need one.",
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
					"help": "Turn on if the server supports tool_choice.",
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
					"label": "Parallel tool calls",
					"help": "Turn on if the server supports the parallel tool calls setting.",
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
					"help": "Candidates see replies as they’re written.",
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
					"label": "Use max_completion_tokens",
					"help": "Some providers need it for newer models.",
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
					"label": "Usage in stream",
					"help": "Gives exact token counts when streaming. Without it, usage is estimated high.",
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
					"label": "Largest response",
					"help": "In bytes. A longer reply ends with an error.",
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
			"help": "Secrets for the plugins built into this server.",
			"editable": true,
			"testable": true,
			"fields": [
				{
					"path": "Plugins",
					"type": "map",
					"label": "Plugins",
					"help": "Each plugin’s secrets, by plugin ID.",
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
