import UIKit

enum ImageUtils {
    /// 긴 변이 maxDimension(px)을 넘지 않도록 줄입니다. 사진 방향(EXIF)도 이때 바로잡힙니다.
    static func resized(_ image: UIImage, maxDimension: CGFloat) -> UIImage {
        let size = image.size
        let scale = min(1, maxDimension / max(size.width, size.height))
        let newSize = CGSize(width: (size.width * scale).rounded(), height: (size.height * scale).rounded())
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        return UIGraphicsImageRenderer(size: newSize, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: newSize))
        }
    }

    /// 시계 방향으로 90도 돌립니다.
    static func rotatedRight(_ image: UIImage) -> UIImage {
        let newSize = CGSize(width: image.size.height, height: image.size.width)
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = image.scale
        return UIGraphicsImageRenderer(size: newSize, format: format).image { context in
            let cg = context.cgContext
            cg.translateBy(x: newSize.width / 2, y: newSize.height / 2)
            cg.rotate(by: .pi / 2)
            image.draw(in: CGRect(x: -image.size.width / 2, y: -image.size.height / 2,
                                  width: image.size.width, height: image.size.height))
        }
    }

    static func jpegData(_ image: UIImage, maxDimension: CGFloat, quality: CGFloat = 0.8) -> Data {
        resized(image, maxDimension: maxDimension).jpegData(compressionQuality: quality) ?? Data()
    }
}
