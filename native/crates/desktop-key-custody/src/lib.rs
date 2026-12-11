// ---------------------------------------------------------------------------------------------
// Copyright (c) 2026 Sudosy Labs. All rights reserved.
// Licensed under the GNU Affero General Public License, version 3 only.
// See LICENSE in the project root for license information.
// SPDX-License-Identifier: AGPL-3.0-only
// ---------------------------------------------------------------------------------------------

//! Privileged identity adapter. No observation, generic key import, or private-key export.
// Node-API owns argument conversion and requires owned values for these exports.
#![allow(clippy::needless_pass_by_value)]
use napi::{
    Env, Error, Result, Task,
    bindgen_prelude::{AsyncTask, Buffer},
};
use napi_derive::napi;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "windows")]
mod windows;
#[cfg(target_os = "macos")]
use macos as platform;
#[cfg(target_os = "windows")]
use windows as platform;
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
mod platform {
    pub fn public_key(_: &str) -> Result<Vec<u8>, ()> {
        Err(())
    }
    pub fn sign(_: &str, _: &[u8]) -> Result<Vec<u8>, ()> {
        Err(())
    }
    pub fn delete(_: &str) -> Result<(), ()> {
        Err(())
    }
}
fn scope(value: &str) -> Result<()> {
    if value.len() == 64
        && value
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
    {
        Ok(())
    } else {
        Err(Error::from_reason("Invalid key scope"))
    }
}
fn unavailable(_: ()) -> Error {
    Error::from_reason("Native key custody unavailable")
}
/// Loads or creates one installation key off the JavaScript thread.
pub struct PublicKey {
    key_scope: String,
}

impl Task for PublicKey {
    type Output = Vec<u8>;
    type JsValue = Buffer;

    fn compute(&mut self) -> Result<Self::Output> {
        platform::public_key(&self.key_scope).map_err(unavailable)
    }

    fn resolve(&mut self, _: Env, output: Self::Output) -> Result<Self::JsValue> {
        Ok(Buffer::from(output))
    }
}

/// Load or create the installation public key on a worker.
/// # Errors
/// Rejects invalid scopes or unavailable/nonconforming OS custody.
#[napi]
pub fn public_key(key_scope: String) -> Result<AsyncTask<PublicKey>> {
    scope(&key_scope)?;

    Ok(AsyncTask::new(PublicKey { key_scope }))
}

/// Signs one SHA-256 digest off the JavaScript thread.
pub struct SignDigest {
    key_scope: String,
    digest: [u8; 32],
}

impl Task for SignDigest {
    type Output = Vec<u8>;
    type JsValue = Buffer;

    fn compute(&mut self) -> Result<Self::Output> {
        platform::sign(&self.key_scope, &self.digest).map_err(unavailable)
    }

    fn resolve(&mut self, _: Env, output: Self::Output) -> Result<Self::JsValue> {
        Ok(Buffer::from(output))
    }
}

/// Sign one SHA-256 digest on a worker without exporting key material.
/// # Errors
/// Rejects invalid input, missing keys, or unavailable OS custody.
#[napi]
pub fn sign_digest(key_scope: String, digest: Buffer) -> Result<AsyncTask<SignDigest>> {
    scope(&key_scope)?;
    let digest = digest
        .as_ref()
        .try_into()
        .map_err(|_| Error::from_reason("Invalid signing digest"))?;

    Ok(AsyncTask::new(SignDigest { key_scope, digest }))
}

/// Removes one installation key off the JavaScript thread.
pub struct DeleteKey {
    key_scope: String,
}

impl Task for DeleteKey {
    type Output = ();
    type JsValue = ();

    fn compute(&mut self) -> Result<Self::Output> {
        platform::delete(&self.key_scope).map_err(unavailable)
    }

    fn resolve(&mut self, _: Env, (): Self::Output) -> Result<Self::JsValue> {
        Ok(())
    }
}

/// Remove one installation key on a worker.
/// # Errors
/// Rejects invalid scopes or unsuccessful OS deletion.
#[napi]
pub fn delete_key(key_scope: String) -> Result<AsyncTask<DeleteKey>> {
    scope(&key_scope)?;

    Ok(AsyncTask::new(DeleteKey { key_scope }))
}
