-- phpMyAdmin SQL Dump
-- version 5.2.0
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 30, 2026 at 01:56 PM
-- Server version: 10.4.27-MariaDB
-- PHP Version: 7.4.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `dieline_generator`
--

-- --------------------------------------------------------

--
-- Table structure for table `assets`
--

CREATE TABLE `assets` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `disk` varchar(32) NOT NULL DEFAULT 'public',
  `path` varchar(255) DEFAULT NULL,
  `thumbnail_path` varchar(255) DEFAULT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime` varchar(100) DEFAULT NULL,
  `size` bigint(20) UNSIGNED DEFAULT NULL,
  `width` int(10) UNSIGNED DEFAULT NULL,
  `height` int(10) UNSIGNED DEFAULT NULL,
  `url` varchar(255) NOT NULL,
  `type` varchar(32) NOT NULL,
  `owner_session` varchar(120) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `assets`
--

INSERT INTO `assets` (`id`, `disk`, `path`, `thumbnail_path`, `original_name`, `mime`, `size`, `width`, `height`, `url`, `type`, `owner_session`, `created_at`, `updated_at`) VALUES
(1, 'public', 'uploads/2026/11/eee2013a-e882-404b-b5a5-36feb91eb2ce.png', 'uploads/2026/11/eee2013a-e882-404b-b5a5-36feb91eb2ce-thumb.webp', 'test-logo.png', 'image/png', 258331, 600, 400, '/storage/uploads/2026/11/eee2013a-e882-404b-b5a5-36feb91eb2ce.png', 'image', '71c18660-5dec-4321-b240-c99d209926c3', '2026-11-27 01:37:21', '2026-11-27 01:37:22'),
(2, 'public', 'uploads/2026/11/989f4b1a-4b62-4efd-95cb-ab225ae3cd69.svg', NULL, 'rigid-lid-base-200x150x60mm.svg', 'image/svg+xml', 5938, NULL, NULL, '/storage/uploads/2026/11/989f4b1a-4b62-4efd-95cb-ab225ae3cd69.svg', 'image', '50f40d99-7f29-4722-9f10-f9e2a425d7b1', '2026-11-27 06:27:48', '2026-11-27 06:27:48');

-- --------------------------------------------------------

--
-- Table structure for table `cache`
--

CREATE TABLE `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `cache`
--

INSERT INTO `cache` (`key`, `value`, `expiration`) VALUES
('356a192b7913b04c54574d18c28d46e6395428ab', 'i:1;', 1795788332),
('356a192b7913b04c54574d18c28d46e6395428ab:timer', 'i:1795788332;', 1795788332),
('35b27b1a2b01675b9b02dc28cec12a6b', 'i:1;', 1795778362),
('35b27b1a2b01675b9b02dc28cec12a6b:timer', 'i:1795778362;', 1795778362),
('5c785c036466adea360111aa28563bfd556b5fba', 'i:1;', 1796042681),
('5c785c036466adea360111aa28563bfd556b5fba:timer', 'i:1796042681;', 1796042681),
('61aef841a5f4de68a0b9100caa326f36', 'i:1;', 1795763850),
('61aef841a5f4de68a0b9100caa326f36:timer', 'i:1795763850;', 1795763850),
('livewire-rate-limiter:16d36dff9abd246c67dfac3e63b993a169af77e6', 'i:1;', 1795779153),
('livewire-rate-limiter:16d36dff9abd246c67dfac3e63b993a169af77e6:timer', 'i:1795779153;', 1795779153);

-- --------------------------------------------------------

--
-- Table structure for table `cache_locks`
--

CREATE TABLE `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `custom_box_uploads`
--

CREATE TABLE `custom_box_uploads` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `kind` enum('dieline','model','photo') NOT NULL,
  `file` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime` varchar(100) DEFAULT NULL,
  `size` bigint(20) UNSIGNED DEFAULT NULL,
  `converted_file` varchar(255) DEFAULT NULL,
  `parsed_panels` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`parsed_panels`)),
  `fold_mapping` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`fold_mapping`)),
  `meta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`meta`)),
  `error` text DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `owner` varchar(120) DEFAULT NULL,
  `reviewed_by` bigint(20) UNSIGNED DEFAULT NULL,
  `review_notes` text DEFAULT NULL,
  `reviewed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `designs`
--

CREATE TABLE `designs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`data`)),
  `thumbnail` varchar(255) DEFAULT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `session_id` varchar(120) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `designs`
--

INSERT INTO `designs` (`id`, `name`, `data`, `thumbnail`, `user_id`, `session_id`, `created_at`, `updated_at`) VALUES
(1, 'Mailer Box design', '{\"source\":{\"kind\":\"parametric\",\"params\":{\"style\":\"mailer\",\"length\":220,\"width\":160,\"depth\":70,\"thickness\":1.5,\"unit\":\"mm\",\"construction\":\"corrugated\"}},\"outside\":[{\"id\":\"obj-mwymh3vz-1\",\"type\":\"shape\",\"side\":\"outside\",\"props\":{\"shape\":\"rect\",\"width\":74.55,\"height\":74.55,\"rx\":0,\"fill\":\"#6366f1\",\"stroke\":null,\"strokeWidth\":0,\"left\":328.5,\"top\":358.5,\"angle\":0,\"scaleX\":1,\"scaleY\":1,\"opacity\":1},\"locked\":false},{\"id\":\"obj-mwymh4rr-2\",\"type\":\"shape\",\"side\":\"outside\",\"props\":{\"shape\":\"circle\",\"width\":74.55,\"height\":74.55,\"rx\":0,\"fill\":\"#6366f1\",\"stroke\":null,\"strokeWidth\":0,\"left\":248.5,\"top\":358.5,\"angle\":0,\"scaleX\":1,\"scaleY\":1,\"opacity\":1},\"locked\":false}],\"inside\":[],\"faceColors\":[],\"material\":\"white\"}', NULL, NULL, '71c18660-5dec-4321-b240-c99d209926c3', '2026-11-27 01:51:45', '2026-11-27 01:51:45');

-- --------------------------------------------------------

--
-- Table structure for table `failed_jobs`
--

CREATE TABLE `failed_jobs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `icons`
--

CREATE TABLE `icons` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `svg` longtext NOT NULL,
  `category` varchar(255) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `icons`
--

INSERT INTO `icons` (`id`, `name`, `svg`, `category`, `active`, `created_at`, `updated_at`) VALUES
(1, 'This side up', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 20V5M4 8l3-3 3 3M17 20V5M14 8l3-3 3 3\"></path><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M3 21h18\"></path></svg>', 'Handling', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(2, 'Fragile', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 3h10l-1 6a4 4 0 0 1-8 0L7 3zM12 13v7M8 21h8\"></path><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11 3l1.5 3-2 2\"></path></svg>', 'Handling', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(3, 'Keep dry', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M3 12a9 9 0 0 1 18 0H3zM12 12v6a2 2 0 0 0 4 0\"></path><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6 4l-1 2M10 2.5l-.5 1.5M18 4l1 2\"></path></svg>', 'Handling', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(4, 'Recyclable', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9 5.5l3-3 3 3M12 2.5v7M4.5 15l-1.5 4h4.5M3 19l5-8.5M19.5 15l1.5 4h-4.5M21 19l-5-8.5M8 21h8\"></path></svg>', 'Eco', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(5, 'Leaf', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l8-8\"></path></svg>', 'Eco', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(6, 'Heart', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#0f172a\" d=\"M12 20.5l-1.4-1.3C5.4 14.6 2 11.5 2 7.7 2 4.6 4.4 2.2 7.5 2.2c1.7 0 3.4.8 4.5 2.1 1.1-1.3 2.8-2.1 4.5-2.1 3.1 0 5.5 2.4 5.5 5.5 0 3.8-3.4 6.9-8.6 11.5L12 20.5z\"></path></svg>', 'Decorative', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(7, 'Star', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#0f172a\" d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z\"></path></svg>', 'Decorative', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(8, 'Badge check', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><circle fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" cx=\"12\" cy=\"12\" r=\"9\"></circle><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M8 12.5l2.5 2.5L16 9.5\"></path></svg>', 'Decorative', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(9, 'Box', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M3 7.5L12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5l9 4.5 9-4.5M12 12v9\"></path></svg>', 'Shipping', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(10, 'Truck', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"none\" stroke=\"#0f172a\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M2 6h11v10H2zM13 9h4l4 4v3h-8zM6 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01\"></path></svg>', 'Shipping', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09');

-- --------------------------------------------------------

--
-- Table structure for table `jobs`
--

CREATE TABLE `jobs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint(3) UNSIGNED NOT NULL,
  `reserved_at` int(10) UNSIGNED DEFAULT NULL,
  `available_at` int(10) UNSIGNED NOT NULL,
  `created_at` int(10) UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `job_batches`
--

CREATE TABLE `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `materials`
--

CREATE TABLE `materials` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `category` varchar(255) DEFAULT NULL,
  `properties` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`properties`)),
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `materials`
--

INSERT INTO `materials` (`id`, `name`, `slug`, `image`, `category`, `properties`, `active`, `created_at`, `updated_at`) VALUES
(3, 'Transparent', 'transparent', NULL, 'board', '{\"group\":\"Specialty\",\"sortOrder\":190,\"outside\":\"#e6f0f7\",\"inside\":\"#e6f0f7\",\"roughness\":0.15,\"bumpScale\":0,\"constructions\":[\"folding\"]}', 1, '2026-11-26 08:26:28', '2026-11-30 02:48:55'),
(4, 'Wrap Paper', 'wrap-paper', NULL, 'wrap', '{\"group\":\"Rigid & Wrap\",\"sortOrder\":200,\"outside\":\"#f4f1ea\",\"inside\":\"#e9e4d8\",\"roughness\":0.68,\"bumpScale\":0.08,\"constructions\":[\"rigid\"]}', 1, '2026-11-26 08:26:28', '2026-11-30 02:48:55'),
(5, 'Linen', 'linen', NULL, 'wrap', '{\"group\":\"Rigid & Wrap\",\"sortOrder\":210,\"outside\":\"#ede7dc\",\"inside\":\"#e2dacb\",\"roughness\":0.88,\"bumpScale\":0.35,\"constructions\":[\"rigid\"]}', 1, '2026-11-26 08:26:28', '2026-11-30 02:48:55'),
(6, 'Leatherette', 'leatherette', NULL, 'wrap', '{\"group\":\"Rigid & Wrap\",\"sortOrder\":220,\"outside\":\"#2b2d34\",\"inside\":\"#3a3d45\",\"roughness\":0.56,\"bumpScale\":0.45,\"constructions\":[\"rigid\"]}', 1, '2026-11-26 08:26:28', '2026-11-30 02:48:55'),
(8, '210g white paperboard(0.27mm)', 'white-210g', NULL, 'board', '{\"group\":\"White Paperboard\",\"thicknessMm\":0.27,\"sortOrder\":10,\"outside\":\"#f8fafc\",\"inside\":\"#eef1f4\",\"roughness\":0.72,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(9, '250g white paperboard(0.35mm)', 'white-250g', NULL, 'board', '{\"group\":\"White Paperboard\",\"thicknessMm\":0.35,\"sortOrder\":20,\"outside\":\"#f8fafc\",\"inside\":\"#eef1f4\",\"roughness\":0.74,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(10, '300g white paperboard(0.42mm)', 'white-300g', NULL, 'board', '{\"group\":\"White Paperboard\",\"thicknessMm\":0.42,\"sortOrder\":30,\"outside\":\"#f8fafc\",\"inside\":\"#eef1f4\",\"roughness\":0.76,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(11, '350g white paperboard(0.5mm)', 'white-350g', NULL, 'board', '{\"group\":\"White Paperboard\",\"thicknessMm\":0.5,\"sortOrder\":40,\"outside\":\"#f8fafc\",\"inside\":\"#eef1f4\",\"roughness\":0.78,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(12, '400g white paperboard(0.55mm)', 'white-400g', NULL, 'board', '{\"group\":\"White Paperboard\",\"thicknessMm\":0.55,\"sortOrder\":50,\"outside\":\"#f8fafc\",\"inside\":\"#eef1f4\",\"roughness\":0.8,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(13, '120g kraft paperboard(0.14mm)', 'kraft-120g', NULL, 'board', '{\"group\":\"Kraft Paperboard\",\"thicknessMm\":0.14,\"sortOrder\":60,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.9,\"bumpScale\":0.12,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(14, '190g kraft paperboard(0.26mm)', 'kraft-190g', NULL, 'board', '{\"group\":\"Kraft Paperboard\",\"thicknessMm\":0.26,\"sortOrder\":70,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.91,\"bumpScale\":0.14,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(15, '250g kraft paperboard(0.33mm)', 'kraft-250g', NULL, 'board', '{\"group\":\"Kraft Paperboard\",\"thicknessMm\":0.33,\"sortOrder\":80,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.92,\"bumpScale\":0.14,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(16, '350g kraft paperboard(0.46mm)', 'kraft-350g', NULL, 'board', '{\"group\":\"Kraft Paperboard\",\"thicknessMm\":0.46,\"sortOrder\":90,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.93,\"bumpScale\":0.15,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(17, 'Custom kraft paperboard', 'kraft-custom', NULL, 'board', '{\"group\":\"Kraft Paperboard\",\"customizable\":true,\"sortOrder\":100,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.92,\"bumpScale\":0.14,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(18, '200g art paper(0.2mm)', 'art-200g', NULL, 'board', '{\"group\":\"Art Paper\",\"thicknessMm\":0.2,\"sortOrder\":110,\"outside\":\"#fcfcfd\",\"inside\":\"#f1f5f9\",\"roughness\":0.42,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(19, '350g art paper(0.32mm)', 'art-350g', NULL, 'board', '{\"group\":\"Art Paper\",\"thicknessMm\":0.32,\"sortOrder\":120,\"outside\":\"#fcfcfd\",\"inside\":\"#f1f5f9\",\"roughness\":0.45,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(20, 'Custom art paper', 'art-custom', NULL, 'board', '{\"group\":\"Art Paper\",\"customizable\":true,\"sortOrder\":130,\"outside\":\"#fcfcfd\",\"inside\":\"#f1f5f9\",\"roughness\":0.44,\"bumpScale\":0,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(21, 'N-flute', 'corrugated-n', NULL, 'board', '{\"group\":\"Corrugated Board\",\"thicknessMm\":0.8,\"sortOrder\":140,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.88,\"bumpScale\":0.16,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(22, 'F-flute', 'corrugated-f', NULL, 'board', '{\"group\":\"Corrugated Board\",\"thicknessMm\":0.9,\"sortOrder\":150,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.88,\"bumpScale\":0.16,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(23, 'E-flute', 'corrugated-e', NULL, 'board', '{\"group\":\"Corrugated Board\",\"thicknessMm\":1.5,\"sortOrder\":160,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.9,\"bumpScale\":0.18,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(24, 'B-flute', 'corrugated-b', NULL, 'board', '{\"group\":\"Corrugated Board\",\"thicknessMm\":3,\"sortOrder\":170,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.92,\"bumpScale\":0.2,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55'),
(25, 'Custom corrugated board', 'corrugated-custom', NULL, 'board', '{\"group\":\"Corrugated Board\",\"customizable\":true,\"sortOrder\":180,\"outside\":\"#c8a27a\",\"inside\":\"#b98f63\",\"roughness\":0.9,\"bumpScale\":0.18,\"constructions\":[\"folding\",\"corrugated\",\"rigid\"]}', 1, '2026-11-30 02:48:55', '2026-11-30 02:48:55');

-- --------------------------------------------------------

--
-- Table structure for table `media`
--

CREATE TABLE `media` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `model_type` varchar(255) NOT NULL,
  `model_id` bigint(20) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `collection_name` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `mime_type` varchar(255) DEFAULT NULL,
  `disk` varchar(255) NOT NULL,
  `conversions_disk` varchar(255) DEFAULT NULL,
  `size` bigint(20) UNSIGNED NOT NULL,
  `manipulations` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`manipulations`)),
  `custom_properties` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`custom_properties`)),
  `generated_conversions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`generated_conversions`)),
  `responsive_images` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`responsive_images`)),
  `order_column` int(10) UNSIGNED DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `migrations`
--

CREATE TABLE `migrations` (
  `id` int(10) UNSIGNED NOT NULL,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `migrations`
--

INSERT INTO `migrations` (`id`, `migration`, `batch`) VALUES
(1, '0001_01_01_000000_create_users_table', 1),
(2, '0001_01_01_000001_create_cache_table', 1),
(3, '0001_01_01_000002_create_jobs_table', 1),
(4, '2026_11_26_132439_create_media_table', 1),
(5, '2026_11_26_140001_create_products_table', 1),
(6, '2026_11_26_140002_create_designs_table', 1),
(7, '2026_11_26_140003_create_shared_designs_table', 1),
(8, '2026_11_26_140004_create_quotes_table', 1),
(9, '2026_11_26_140005_create_custom_box_uploads_table', 1),
(10, '2026_11_26_140006_create_assets_table', 1),
(11, '2026_11_26_140007_create_editor_library_tables', 1),
(12, '2026_11_27_120000_add_file_columns_to_assets_table', 2),
(13, '2026_11_27_120100_add_is_admin_to_users_table', 3),
(14, '2026_11_28_090000_extend_custom_box_uploads_table', 4);

-- --------------------------------------------------------

--
-- Table structure for table `password_reset_tokens`
--

CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `patterns`
--

CREATE TABLE `patterns` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `svg` longtext NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `category` varchar(255) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `patterns`
--

INSERT INTO `patterns` (`id`, `name`, `svg`, `image`, `category`, `active`, `created_at`, `updated_at`) VALUES
(1, 'Polka dots', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><circle cx=\"5\" cy=\"5\" r=\"2.2\" fill=\"#0f172a\"></circle><circle cx=\"15\" cy=\"15\" r=\"2.2\" fill=\"#0f172a\"></circle></svg>', NULL, 'Geometric', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(2, 'Diagonal stripes', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M-5 5L5-5M0 20L20 0M15 25L25 15\" stroke=\"#0f172a\" stroke-width=\"3\"></path></svg>', NULL, 'Geometric', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(3, 'Grid', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><path d=\"M0 10h20M10 0v20\" stroke=\"#0f172a\" stroke-width=\"1.2\" fill=\"none\"></path></svg>', NULL, 'Geometric', 1, '2026-11-27 06:23:09', '2026-11-27 06:26:03'),
(4, 'Chevron', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 12\"><path d=\"M0 10l6-6 6 6 6-6 6 6\" stroke=\"#0f172a\" stroke-width=\"2\" fill=\"none\"></path></svg>', NULL, 'Geometric', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09'),
(5, 'Waves', '<?xml version=\"1.0\" encoding=\"UTF-8\"?> <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 40 12\"><path d=\"M0 6c5-6 10-6 20 0s15 6 20 0\" stroke=\"#0f172a\" stroke-width=\"1.6\" fill=\"none\"></path></svg>', NULL, 'Organic', 1, '2026-11-27 06:23:09', '2026-11-27 06:23:09');

-- --------------------------------------------------------

--
-- Table structure for table `products`
--

CREATE TABLE `products` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `style` varchar(255) NOT NULL,
  `construction` enum('folding','rigid','corrugated') NOT NULL DEFAULT 'folding',
  `default_params` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`default_params`)),
  `glb_url` varchar(255) DEFAULT NULL,
  `thumbnail` varchar(255) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `products`
--

INSERT INTO `products` (`id`, `name`, `slug`, `style`, `construction`, `default_params`, `glb_url`, `thumbnail`, `active`, `created_at`, `updated_at`) VALUES
(1, 'Mailer Box', 'mailer-box', 'mailer', 'corrugated', '{\"style\":\"mailer\",\"length\":220,\"width\":160,\"depth\":70,\"thickness\":1.5,\"unit\":\"mm\",\"construction\":\"corrugated\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(2, 'Reverse Tuck Box', 'reverse-tuck', 'reverse-tuck', 'folding', '{\"style\":\"reverse-tuck\",\"length\":100,\"width\":60,\"depth\":140,\"thickness\":0.4,\"unit\":\"mm\",\"construction\":\"folding\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(3, 'Straight Tuck Box', 'straight-tuck', 'straight-tuck', 'folding', '{\"style\":\"straight-tuck\",\"length\":100,\"width\":60,\"depth\":140,\"thickness\":0.4,\"unit\":\"mm\",\"construction\":\"folding\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(4, 'Burger Box', 'burger-box', 'burger', 'folding', '{\"style\":\"burger\",\"length\":115,\"width\":115,\"depth\":85,\"thickness\":0.4,\"unit\":\"mm\",\"construction\":\"folding\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(5, 'Open Tray', 'tray', 'tray', 'folding', '{\"style\":\"tray\",\"length\":180,\"width\":120,\"depth\":45,\"thickness\":0.5,\"unit\":\"mm\",\"construction\":\"folding\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(6, 'Box Sleeve', 'sleeve', 'sleeve', 'folding', '{\"style\":\"sleeve\",\"length\":150,\"width\":100,\"depth\":40,\"thickness\":0.35,\"unit\":\"mm\",\"construction\":\"folding\"}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(7, 'Rigid Lid & Base', 'rigid-lid-base', 'rigid-lid-base', 'rigid', '{\"style\":\"rigid-lid-base\",\"length\":200,\"width\":150,\"depth\":60,\"thickness\":2,\"unit\":\"mm\",\"construction\":\"rigid\",\"rigid\":{\"boardThickness\":2,\"turnIn\":18,\"lidDepth\":30,\"lidClearance\":1.5}}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(8, 'Rigid Magnetic Closure', 'rigid-magnetic', 'rigid-magnetic', 'rigid', '{\"style\":\"rigid-magnetic\",\"length\":220,\"width\":160,\"depth\":70,\"thickness\":2,\"unit\":\"mm\",\"construction\":\"rigid\",\"rigid\":{\"boardThickness\":2,\"turnIn\":18,\"magnet\":true}}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(9, 'Rigid Drawer Box', 'rigid-drawer', 'rigid-drawer', 'rigid', '{\"style\":\"rigid-drawer\",\"length\":180,\"width\":120,\"depth\":45,\"thickness\":2,\"unit\":\"mm\",\"construction\":\"rigid\",\"rigid\":{\"boardThickness\":2,\"turnIn\":16,\"lidClearance\":1.5,\"ribbonPull\":true}}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(10, 'Rigid Shoulder & Neck', 'rigid-shoulder', 'rigid-shoulder', 'rigid', '{\"style\":\"rigid-shoulder\",\"length\":180,\"width\":130,\"depth\":75,\"thickness\":2,\"unit\":\"mm\",\"construction\":\"rigid\",\"rigid\":{\"boardThickness\":2,\"turnIn\":18,\"lidDepth\":35,\"lidClearance\":1.5,\"shoulderHeight\":20}}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28'),
(11, 'Rigid Book Style', 'rigid-book', 'rigid-book', 'rigid', '{\"style\":\"rigid-book\",\"length\":210,\"width\":150,\"depth\":55,\"thickness\":2,\"unit\":\"mm\",\"construction\":\"rigid\",\"rigid\":{\"boardThickness\":2,\"turnIn\":18}}', NULL, NULL, 1, '2026-11-26 08:26:28', '2026-11-26 08:26:28');

-- --------------------------------------------------------

--
-- Table structure for table `quotes`
--

CREATE TABLE `quotes` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `customer_name` varchar(255) NOT NULL,
  `customer_email` varchar(255) NOT NULL,
  `customer_phone` varchar(255) NOT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `length` decimal(10,2) NOT NULL,
  `width` decimal(10,2) NOT NULL,
  `depth` decimal(10,2) NOT NULL,
  `unit` varchar(8) NOT NULL DEFAULT 'in',
  `quantity` int(10) UNSIGNED NOT NULL,
  `construction` varchar(255) DEFAULT NULL,
  `board_thickness` varchar(255) DEFAULT NULL,
  `paper` varchar(255) DEFAULT NULL,
  `finishes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`finishes`)),
  `insert_type` varchar(255) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `design_id` bigint(20) UNSIGNED DEFAULT NULL,
  `outside_png` varchar(255) DEFAULT NULL,
  `inside_png` varchar(255) DEFAULT NULL,
  `print_pdf` varchar(255) DEFAULT NULL,
  `status` enum('new','contacted','quoted','won','lost') NOT NULL DEFAULT 'new',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `quotes`
--

INSERT INTO `quotes` (`id`, `customer_name`, `customer_email`, `customer_phone`, `company_name`, `length`, `width`, `depth`, `unit`, `quantity`, `construction`, `board_thickness`, `paper`, `finishes`, `insert_type`, `notes`, `design_id`, `outside_png`, `inside_png`, `print_pdf`, `status`, `created_at`, `updated_at`) VALUES
(1, 'Test User', 'test@example.com', '0000000000', NULL, '200.00', '150.00', '60.00', 'mm', 500, 'rigid', '2 mm chipboard', 'Leatherette', '[\"Gold foil\",\"Soft-touch\"]', 'EVA', NULL, NULL, 'quotes/1/outside.png', 'quotes/1/inside.png', NULL, 'new', '2026-11-27 03:13:15', '2026-11-27 03:13:15'),
(2, 'syed hassan', 'shassanali223@gmail.com', '+923224710891', NULL, '220.00', '160.00', '70.00', 'mm', 500, 'corrugated', 'B-flute', NULL, '[]', NULL, NULL, NULL, 'quotes/2/outside.png', 'quotes/2/inside.png', NULL, 'new', '2026-11-27 06:18:22', '2026-11-27 06:18:22');

-- --------------------------------------------------------

--
-- Table structure for table `sessions`
--

CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sessions`
--

INSERT INTO `sessions` (`id`, `user_id`, `ip_address`, `user_agent`, `payload`, `last_activity`) VALUES
('9GZ31dMCeHa9cqqarRi5SU1zSy7A36qkT8tOiOkl', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiSUpEU2huTTVuVDl5RVhCWDc0YlZPckwyajdIU0djYndJSFRtNmV5SiI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiZDRjZDM5YzdhM2JkYTc5MjEwYzJjYTZhNGQ3M2Y0OTE0NzY4ZDE1OTMyYjE0ODU4Mjk5MDg3Nzc5MWE3YzE3NiI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czo0MToiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvci9yaWdpZC1kcmF3ZXIiO3M6NToicm91dGUiO3M6NjoiZWRpdG9yIjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1796016196),
('c9F5bZIw78hXXOBAEcEGNXsp9FwvT3u9QK5ijvvv', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Claude/6.28899.6 Chrome/156.0.8078.100 Safari/537.36 MSIX', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoia1RoaEhXendaMkxWNUIzWU9LZGw2cHlCejF1OFFxMHNJb3V5d2V5SSI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiZTE0NDgxZmI1ZmRlM2M0YmJkNWM1YzQ1ZWFmMjM0ZDc5OGNjNTgyYTE3ZjgzODY3MTIwZWNkZjk0MDk2NzY4OCI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czoyODoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvciI7czo1OiJyb3V0ZSI7czo2OiJlZGl0b3IiO31zOjY6Il9mbGFzaCI7YToyOntzOjM6Im9sZCI7YTowOnt9czozOiJuZXciO2E6MDp7fX19', 1796016216),
('CFiaJ1ZxMpqjIZrx6Y7a8UWBnegTUrs6L5sxZdXY', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT; Windows NT 10.0; en-US) WindowsPowerShell/5.1.22621.4249', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoib0Q4UE1vMldVNW14eHBTRGtWUHc0WTkyWUFtUW9aUjFZNURRQk9MYSI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiZDllODNjMjM2YmQ2MjE0NzYyMzU3MjZiM2NlNzUzM2Q0OGExZTBjYmQ2OWQwYzk4NGNkMDRmZjM4ZTRjODExMiI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czoyNzoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2xvZ2luIjtzOjU6InJvdXRlIjtzOjU6ImxvZ2luIjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1796038773),
('DMEwl4j6165gHSuI6RKXwrwMXOAFLrnglX2T9PRd', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiN05LV1ZydjNHa1VCZTlUZURBUXJFOWRBeGRicGpvNldsUWZzTXNlYiI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiNDBiOWE1ODY5ZGUxMTBlNDFhYmZmYWI4MTNiMTcyOTA2Mjg1N2U2Y2YyY2NhY2I1YzljYzE5NTI4NjJhN2I2NSI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czozMzoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2FwaS9saWJyYXJ5IjtzOjU6InJvdXRlIjtzOjExOiJhcGkubGlicmFyeSI7fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1796016186),
('J2lbxwgbbrIJdzQrTASkWuVI7hRs6EtyEZAsEITx', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo1OntzOjY6Il90b2tlbiI7czo0MDoiUkdicEx1SDV6aFd3U0xIR0RPVTY1NTBtalBmSElhVUhHUGs2SmNWcyI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiZTg4MDAzMzBmNGYwOWIyNThjNDczY2FiZDIxZGM1MjVhNDQwOTUxYjVlNGIzNmQ3ZGQzYjc3MGMxYzZlNTYzNyI7fX1zOjM6InVybCI7YToxOntzOjg6ImludGVuZGVkIjtzOjQxOiJodHRwOi8vMTI3LjAuMC4xOjgwMDAvYWRtaW4vbGlicmFyeS9pY29ucyI7fXM6OToiX3ByZXZpb3VzIjthOjI6e3M6MzoidXJsIjtzOjQxOiJodHRwOi8vMTI3LjAuMC4xOjgwMDAvYWRtaW4vbGlicmFyeS9pY29ucyI7czo1OiJyb3V0ZSI7czo0NDoiZmlsYW1lbnQuYWRtaW4ucmVzb3VyY2VzLmxpYnJhcnkuaWNvbnMuaW5kZXgiO31zOjY6Il9mbGFzaCI7YToyOntzOjM6Im9sZCI7YTowOnt9czozOiJuZXciO2E6MDp7fX19', 1796016210),
('o2FzD2Ozh8cEvmJFov2cS0OhzxqTvUB6jYTeEQ9I', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoibG9Ub1pRbkowRktBTXRGVnJIcGFkcjdoSkozckpmM0FGM2cwNGlOMSI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiOWExNGU1MWE0Y2RkZjM1NGE5Nzg0NDhmNTViNDIzOGYwNjQ1YTk5ZWJjMmFiMWIxMTQ4MzkzYWE0MTlkYjllNiI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czoyODoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvciI7czo1OiJyb3V0ZSI7czo2OiJlZGl0b3IiO31zOjY6Il9mbGFzaCI7YToyOntzOjM6Im9sZCI7YTowOnt9czozOiJuZXciO2E6MDp7fX19', 1796016185),
('pAWqUnjB9q6YSUCd42a1ONmJwvJhbjZLEGp5cLYr', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoieE1hNWM3cVZkTDFzazJKWFJveW81UUdNcnZzTVJHOHZWTmYwVjBDWCI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiOTJkYWY5NmFkZjdlZjc3ZWVjNGZmMTEzYjhmNWJlYTBkM2JjZmJiZGFmYTlmODQ1MjBkNGE5NTU5NTU3NWE2YiI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czozMzoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2FkbWluL2xvZ2luIjtzOjU6InJvdXRlIjtzOjI1OiJmaWxhbWVudC5hZG1pbi5hdXRoLmxvZ2luIjt9czo2OiJfZmxhc2giO2E6Mjp7czozOiJvbGQiO2E6MDp7fXM6MzoibmV3IjthOjA6e319fQ==', 1796016208),
('pL13UJbFmBxQWEuBqqhyHvUXXQo0MdRX5qkaMlDI', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Claude/6.28899.6 Chrome/156.0.8078.100 Safari/537.36 MSIX', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiOE1DbTFzNkJlU1VQT3h3MTdLdVBibDBvWXVRMHVGM3RKbDlpTDdDQyI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiODZkZTIwM2I4ZTU2MGU3ODRiZmE0NWI4Y2QyY2RjYTQ3NDc2YjA1OTE5NGJmY2I0MjQxMTY2YmU0YzVlNmI4MiI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czoyODoiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvciI7czo1OiJyb3V0ZSI7czo2OiJlZGl0b3IiO31zOjY6Il9mbGFzaCI7YToyOntzOjM6Im9sZCI7YTowOnt9czozOiJuZXciO2E6MDp7fX19', 1796037451),
('sGTduTuLrEiZ7hXsxeQoOcfOxNwu1q4a6zTi7aMi', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', 'YTo1OntzOjY6Il90b2tlbiI7czo0MDoiNHI3Q3paUzFrMGVLWmt6c1lQTnRTeDNVQU9JWURFek1GNEViaVhHQiI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiMWRmZjE1NDdkODNmZDMzY2I3ZmI3NTZlZTRkNDgwYjFjMzIyOTllYmU1Y2YzYzgxZWRkNWE1MmZkYWIyYzc0NSI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czozOToiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvci9tYWlsZXItYm94IjtzOjU6InJvdXRlIjtzOjY6ImVkaXRvciI7fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fXM6OToiZ3Vlc3Rfa2V5IjtzOjM2OiI0M2VhYjI4MC1mODY1LTRmYzktYTE1NC0xODRkNzZhYzRhOTkiO30=', 1796042621),
('tSsITFj6S8qzzlj2S6XiCvpu6eO80xfZUZoPdkaO', NULL, '127.0.0.1', 'curl/8.19.0', 'YTo0OntzOjY6Il90b2tlbiI7czo0MDoiUENlZDcxYVlMbVhhVW5LY09nOGJBekFIcENVT0FqdHNQTzlSc212NyI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiM2IzZTc3MGUzMDBlOTcwYjgzMmJjOTgxNGEzMGQ3NjAwOWIxNDE5OGNmMGZlYmVlZWFhOTIwZDE3YjNmYTZmZSI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czozOToiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvci9yaWdpZC1ib29rIjtzOjU6InJvdXRlIjtzOjY6ImVkaXRvciI7fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fX0=', 1796016195),
('xPyG80WqLdjZP8AGkhJvp2ONtMuhLHsxS8zfhMcJ', NULL, '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36', 'YTo1OntzOjY6Il90b2tlbiI7czo0MDoiQ0NpeGNYS0Fya1JFUGdKTTZFNDNVdDZMVFZKa0Q3MXdyZFhIblFvUyI7czo4OiJmaWxhbWVudCI7YToxOntzOjEzOiJub3RpZmljYXRpb25zIjthOjE6e3M6NzoibWFpbGJveCI7czo2NDoiODI5MTA3NmNhNWQ4MTE2MmFlNmQ4M2E0Yjg3N2QxOTMwYTQ1NGJhMzIyNmViODE0ZTBiYjBjMDdlMDIxMjM4ZCI7fX1zOjk6Il9wcmV2aW91cyI7YToyOntzOjM6InVybCI7czozOToiaHR0cDovLzEyNy4wLjAuMTo4MDAwL2VkaXRvci9tYWlsZXItYm94IjtzOjU6InJvdXRlIjtzOjY6ImVkaXRvciI7fXM6NjoiX2ZsYXNoIjthOjI6e3M6Mzoib2xkIjthOjA6e31zOjM6Im5ldyI7YTowOnt9fXM6OToiZ3Vlc3Rfa2V5IjtzOjM2OiJiNmFjNWUyOC02MzNiLTQwN2EtYWM0Ny01ODZkOTM5MjAwNjUiO30=', 1796027017);

-- --------------------------------------------------------

--
-- Table structure for table `shared_designs`
--

CREATE TABLE `shared_designs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `token` varchar(64) NOT NULL,
  `design_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`design_data`)),
  `customer_name` varchar(255) NOT NULL,
  `customer_email` varchar(255) NOT NULL,
  `customer_phone` varchar(255) NOT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `shared_designs`
--

INSERT INTO `shared_designs` (`id`, `token`, `design_data`, `customer_name`, `customer_email`, `customer_phone`, `expires_at`, `created_at`, `updated_at`) VALUES
(1, 'wCgDQjl9OUhFNOh4bDpx39AtSjj0HgbZ', '{\"source\":{\"kind\":\"parametric\",\"params\":{\"style\":\"mailer\",\"length\":220,\"width\":160,\"depth\":70,\"thickness\":1.5,\"unit\":\"mm\",\"construction\":\"corrugated\"}},\"outside\":[{\"id\":\"obj-mwyndskx-1\",\"type\":\"text\",\"side\":\"outside\",\"props\":{\"text\":\"Artisan Goods\",\"fontSize\":11.994444444444444,\"fontWeight\":\"normal\",\"fontFamily\":\"Playfair Display\",\"fontStyle\":\"normal\",\"textAlign\":\"center\",\"fill\":\"#0f172a\",\"width\":93.55666666666666,\"left\":248.5,\"top\":292.5,\"angle\":0,\"scaleX\":1,\"scaleY\":1,\"opacity\":1}},{\"id\":\"obj-mwyndskx-2\",\"type\":\"text\",\"side\":\"outside\",\"props\":{\"text\":\"Handmade with care since 2026\",\"fontSize\":4.2333333333333325,\"fontWeight\":\"normal\",\"fontFamily\":\"Lato\",\"fontStyle\":\"normal\",\"textAlign\":\"center\",\"fill\":\"#0f172a\",\"width\":73.65999999999998,\"left\":248.5,\"top\":306.5,\"angle\":0,\"scaleX\":1,\"scaleY\":1,\"opacity\":1}}],\"inside\":[],\"faceColors\":[],\"material\":\"white\"}', 'Test User', 'test@example.com', '0000000000', '2026-12-27 02:16:31', '2026-11-27 02:16:31', '2026-11-27 02:16:31');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `email`, `email_verified_at`, `password`, `is_admin`, `remember_token`, `created_at`, `updated_at`) VALUES
(1, 'Admin User', 'admin@dieline.local', '2026-11-26 08:26:28', '$2y$12$8PU2k2rKrg/HgHZpS4PR1.6OpGQkyXA1b39RZwVX2YiRi5MPuNxsi', 1, NULL, '2026-11-26 08:26:28', '2026-11-26 08:26:28');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `assets`
--
ALTER TABLE `assets`
  ADD PRIMARY KEY (`id`),
  ADD KEY `assets_type_index` (`type`),
  ADD KEY `assets_owner_session_index` (`owner_session`);

--
-- Indexes for table `cache`
--
ALTER TABLE `cache`
  ADD PRIMARY KEY (`key`);

--
-- Indexes for table `cache_locks`
--
ALTER TABLE `cache_locks`
  ADD PRIMARY KEY (`key`);

--
-- Indexes for table `custom_box_uploads`
--
ALTER TABLE `custom_box_uploads`
  ADD PRIMARY KEY (`id`),
  ADD KEY `custom_box_uploads_reviewed_by_foreign` (`reviewed_by`),
  ADD KEY `custom_box_uploads_kind_index` (`kind`),
  ADD KEY `custom_box_uploads_status_index` (`status`),
  ADD KEY `custom_box_uploads_owner_index` (`owner`);

--
-- Indexes for table `designs`
--
ALTER TABLE `designs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `designs_user_id_foreign` (`user_id`),
  ADD KEY `designs_session_id_index` (`session_id`);

--
-- Indexes for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`);

--
-- Indexes for table `icons`
--
ALTER TABLE `icons`
  ADD PRIMARY KEY (`id`),
  ADD KEY `icons_category_index` (`category`),
  ADD KEY `icons_active_index` (`active`);

--
-- Indexes for table `jobs`
--
ALTER TABLE `jobs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `jobs_queue_index` (`queue`);

--
-- Indexes for table `job_batches`
--
ALTER TABLE `job_batches`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `materials`
--
ALTER TABLE `materials`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `materials_slug_unique` (`slug`),
  ADD KEY `materials_category_index` (`category`),
  ADD KEY `materials_active_index` (`active`);

--
-- Indexes for table `media`
--
ALTER TABLE `media`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `media_uuid_unique` (`uuid`),
  ADD KEY `media_model_type_model_id_index` (`model_type`,`model_id`),
  ADD KEY `media_order_column_index` (`order_column`);

--
-- Indexes for table `migrations`
--
ALTER TABLE `migrations`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `password_reset_tokens`
--
ALTER TABLE `password_reset_tokens`
  ADD PRIMARY KEY (`email`);

--
-- Indexes for table `patterns`
--
ALTER TABLE `patterns`
  ADD PRIMARY KEY (`id`),
  ADD KEY `patterns_category_index` (`category`),
  ADD KEY `patterns_active_index` (`active`);

--
-- Indexes for table `products`
--
ALTER TABLE `products`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `products_slug_unique` (`slug`),
  ADD KEY `products_style_index` (`style`),
  ADD KEY `products_construction_index` (`construction`),
  ADD KEY `products_active_index` (`active`);

--
-- Indexes for table `quotes`
--
ALTER TABLE `quotes`
  ADD PRIMARY KEY (`id`),
  ADD KEY `quotes_design_id_foreign` (`design_id`),
  ADD KEY `quotes_status_index` (`status`);

--
-- Indexes for table `sessions`
--
ALTER TABLE `sessions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `sessions_user_id_index` (`user_id`),
  ADD KEY `sessions_last_activity_index` (`last_activity`);

--
-- Indexes for table `shared_designs`
--
ALTER TABLE `shared_designs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `shared_designs_token_unique` (`token`),
  ADD KEY `shared_designs_expires_at_index` (`expires_at`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `users_email_unique` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `assets`
--
ALTER TABLE `assets`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `custom_box_uploads`
--
ALTER TABLE `custom_box_uploads`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `designs`
--
ALTER TABLE `designs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `failed_jobs`
--
ALTER TABLE `failed_jobs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `icons`
--
ALTER TABLE `icons`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `jobs`
--
ALTER TABLE `jobs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `materials`
--
ALTER TABLE `materials`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=26;

--
-- AUTO_INCREMENT for table `media`
--
ALTER TABLE `media`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `migrations`
--
ALTER TABLE `migrations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT for table `patterns`
--
ALTER TABLE `patterns`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `products`
--
ALTER TABLE `products`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `quotes`
--
ALTER TABLE `quotes`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `shared_designs`
--
ALTER TABLE `shared_designs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `custom_box_uploads`
--
ALTER TABLE `custom_box_uploads`
  ADD CONSTRAINT `custom_box_uploads_reviewed_by_foreign` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `designs`
--
ALTER TABLE `designs`
  ADD CONSTRAINT `designs_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `quotes`
--
ALTER TABLE `quotes`
  ADD CONSTRAINT `quotes_design_id_foreign` FOREIGN KEY (`design_id`) REFERENCES `designs` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
